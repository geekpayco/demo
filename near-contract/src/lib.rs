#![allow(clippy::assign_op_pattern)]

use std::collections::{BTreeSet, HashMap};
use std::str::FromStr;

use near_contract_standards::fungible_token::receiver::FungibleTokenReceiver;
use near_sdk::borsh::{self, BorshDeserialize, BorshSerialize};
use near_sdk::collections::{LookupMap, UnorderedMap, UnorderedSet};
use near_sdk::json_types::U128;
use near_sdk::serde::{Deserialize, Serialize};
use near_sdk::{
    env, ext_contract, is_promise_success, near_bindgen, sys, AccountId, Balance, Gas,
    PanicOnDefault, Promise, PromiseOrValue, ONE_YOCTO,
};
use uuid::{Bytes as UuidBytes, Uuid, Version};

uint::construct_uint!(
    pub struct U256(4);
);

#[derive(BorshDeserialize, BorshSerialize, Serialize, Deserialize, Clone)]
#[serde(crate = "near_sdk::serde")]
pub struct FeeFraction {
    pub numerator: u32,
    pub denominator: u32,
}

impl FeeFraction {
    pub fn multiply(&self, value: Balance) -> Balance {
        (U256::from(self.numerator) * U256::from(value) / U256::from(self.denominator)).as_u128()
    }
}

const FEE: FeeFraction = FeeFraction {
    numerator: 1,
    denominator: 1000,
};

#[near_bindgen]
#[derive(BorshDeserialize, BorshSerialize, PanicOnDefault)]
pub struct GeekPay {
    owner_id: AccountId,
    users: UnorderedMap<AccountId, User>,
    fee_balance: LookupMap<AccountId, Balance>,
    invoices: UnorderedMap<UuidBytes, Invoice>,
    white_list: UnorderedSet<AccountId>,
}

#[derive(BorshDeserialize, BorshSerialize, Serialize, Deserialize, Debug, PartialEq, Eq)]
#[serde(crate = "near_sdk::serde")]
pub enum TokenState {
    Unpaid,
    Paid,
    Withdrawn,
}

impl Default for TokenState {
    fn default() -> Self {
        Self::Unpaid
    }
}

#[derive(BorshDeserialize, BorshSerialize, Serialize, Deserialize)]
#[serde(crate = "near_sdk::serde")]
pub struct TokenBalance {
    token_id: AccountId,
    amount: U128,
    #[serde(skip_deserializing)]
    state: TokenState,
    #[serde(skip_deserializing)]
    sender_id: Option<AccountId>,
}

#[derive(BorshDeserialize, BorshSerialize, Serialize, Deserialize)]
#[serde(crate = "near_sdk::serde")]
pub struct Receiver {
    id: AccountId,
    balance: Vec<TokenBalance>,
}

impl Receiver {
    fn get_token_amount(&self, token_id: &AccountId) -> &TokenBalance {
        self.balance
            .iter()
            .find(|x| &x.token_id == token_id)
            .expect("Token not found")
    }

    fn get_token_amount_mut(&mut self, token_id: &AccountId) -> &mut TokenBalance {
        for balance in self.balance.iter_mut() {
            if &balance.token_id == token_id {
                return balance;
            }
        }

        panic!("Token not found");
    }
}

#[derive(BorshDeserialize, BorshSerialize, Serialize)]
#[serde(crate = "near_sdk::serde")]
pub struct Invoice {
    receiver: Receiver,
    is_approved_to_withdraw: bool,
}

#[derive(BorshSerialize, BorshDeserialize, Serialize)]
#[serde(crate = "near_sdk::serde")]
pub struct User {
    is_contractor: bool,
    balance: HashMap<AccountId, U128>,
}

#[ext_contract(ext_token)]
pub trait ExtToken {
    fn ft_transfer(
        &mut self,
        receiver_id: AccountId,
        amount: U128,
        memo: Option<String>,
    ) -> PromiseOrValue<U128>;
}

#[near_bindgen]
impl GeekPay {
    #[init]
    pub fn new(owner_id: AccountId) -> Self {
        Self {
            owner_id,
            users: UnorderedMap::new(b"users0.1.8".to_vec()),
            fee_balance: LookupMap::new(b"fee_balance".to_vec()),
            invoices: UnorderedMap::new(b"invoices0.1.9".to_vec()),
            white_list: UnorderedSet::new(b"white_list".to_vec()),
        }
    }

    pub fn add_token_to_whitelist(&mut self, token_id: AccountId) {
        self.assert_owner();
        self.white_list.insert(&token_id);
    }

    pub fn remove_token_from_whitelist(&mut self, token_id: AccountId) {
        self.assert_owner();
        self.white_list.remove(&token_id);
    }

    pub fn register_user(&mut self, account_id: AccountId) {
        self.assert_owner();
        if self
            .users
            .insert(
                &account_id,
                &User {
                    is_contractor: true,
                    balance: HashMap::new(),
                },
            )
            .is_some()
        {
            panic!("User already exists");
        };
    }

    pub fn create_invoice(&mut self, invoice_id: UuidBytes, receiver: Receiver) {
        self.assert_owner();
        self.validate_uuid(&invoice_id);
        self.check_if_invoice_not_exist(&invoice_id);
        self.check_if_user_exist(&receiver.id);

        let mut unique = BTreeSet::<AccountId>::new();

        for balance in receiver.balance.iter() {
            // self.check_token_if_whitelisted(&balance.token_id);
            unique.insert(balance.token_id.clone());
        }

        assert_eq!(unique.len(), receiver.balance.len(), "Duplicate tokens");

        self.invoices.insert(
            &invoice_id,
            &Invoice {
                receiver,
                is_approved_to_withdraw: false,
            },
        );
    }

    pub fn approve_invoice_to_withdraw(&mut self, invoice_id: UuidBytes) {
        self.assert_owner();
        self.check_if_invoice_exist(&invoice_id);
        let mut invoice = self.invoices.get(&invoice_id).unwrap();
        invoice.is_approved_to_withdraw = true;
        self.invoices.insert(&invoice_id, &invoice);
    }

    #[payable]
    pub fn withdraw(&mut self, invoice_id: &UuidBytes, token_id: &AccountId) -> Promise {
        assert!(
            env::attached_deposit() == ONE_YOCTO,
            "Requires attached deposit of exactly 1 yoctoNEAR"
        );

        self.validate_uuid(invoice_id);
        self.check_if_invoice_exist(invoice_id);

        let mut invoice: Invoice = self.invoices.get(invoice_id).unwrap();

        assert_eq!(
            invoice.receiver.id,
            env::predecessor_account_id(),
            "Not an invoice receiver!"
        );

        self.check_if_invoice_paid(invoice_id, token_id);
        self.check_if_invoice_is_approved_to_withdraw(invoice_id);

        let user: User = self.users.get(&invoice.receiver.id).unwrap();
        let amount = invoice.receiver.get_token_amount(token_id).amount;
        let user_balance = user.balance.get(token_id).unwrap();

        assert!(*user_balance >= amount, "Not enough balance");

        // The state change is needed before the actual withdrawal.
        invoice.receiver.get_token_amount_mut(token_id).state = TokenState::Withdrawn;
        self.invoices.insert(invoice_id, &invoice);

        if token_id == &AccountId::from_str("near.near").unwrap() { // Handling native NEAR token
            Promise::new(invoice.receiver.id.clone()).transfer(amount.into())
                .then(Self::ext(env::current_account_id()).handle_withdraw(
                    &env::predecessor_account_id(),
                    &invoice.receiver.id,
                    token_id,
                    invoice_id,
                    amount,
                ))
        } else { // Handling fungible tokens
            ext_token::ext(token_id.clone())
                .with_attached_deposit(ONE_YOCTO)
                .ft_transfer(invoice.receiver.id.clone(), amount, None)
                .as_return()
                .then(Self::ext(env::current_account_id()).handle_withdraw(
                    &env::predecessor_account_id(),
                    &invoice.receiver.id,
                    token_id,
                    invoice_id,
                    amount,
                ))
        }
    }


    #[payable]
    pub fn rollback(&mut self, invoice_id: &UuidBytes, token_id: &AccountId) -> Promise {
        assert!(
            env::attached_deposit() == ONE_YOCTO,
            "Requires attached deposit of exactly 1 yoctoNEAR"
        );

        self.validate_uuid(invoice_id);
        self.check_if_invoice_exist(invoice_id);
        self.check_if_invoice_paid(invoice_id, token_id);

        let mut invoice: Invoice = self.invoices.get(invoice_id).unwrap();
        let user: User = self.users.get(&invoice.receiver.id).unwrap();

        let mut token_state = invoice.receiver.get_token_amount_mut(token_id);
        let amount = token_state.amount;
        let sender = token_state.sender_id.clone().expect("Sender not recorded");

        assert!(
            sender == env::predecessor_account_id(),
            "Rollback not allowed for non-sender"
        );

        let user_balance = user.balance.get(token_id).unwrap();

        assert!(*user_balance >= amount, "Not enough balance");

        // The state change is needed before the actual withdrawal.
        token_state.state = TokenState::Unpaid;
        self.invoices.insert(invoice_id, &invoice);

        if token_id == &AccountId::from_str("near.near").unwrap() { // Handling native NEAR token
            Promise::new(sender.clone()).transfer(amount.into())
                .then(Self::ext(env::current_account_id()).handle_withdraw(
                    &env::predecessor_account_id(),
                    &invoice.receiver.id,
                    token_id,
                    invoice_id,
                    amount,
                ))
        } else { // Handling fungible tokens
            ext_token::ext(token_id.clone())
                .with_attached_deposit(ONE_YOCTO)
                .ft_transfer(sender.clone(), amount, None)
                .as_return()
                .then(Self::ext(env::current_account_id()).handle_withdraw(
                    &env::predecessor_account_id(),
                    &invoice.receiver.id,
                    token_id,
                    invoice_id,
                    amount,
                ))
        }
    }

    #[private]
    pub fn handle_withdraw(
        &mut self,
        predecessor_id: &AccountId,
        user_id: &AccountId,
        token_id: &AccountId,
        invoice_id: &UuidBytes,
        amount: U128,
    ) {
        if is_promise_success() {
            let mut user: User = self.users.get(user_id).unwrap();
            let user_balance = user.balance.get_mut(token_id).unwrap();
            (*user_balance).0 -= amount.0;
            self.users.insert(user_id, &user);
        } else {
            // Roll back a token state.
            // It relies on the fact that all withdrawals are possible from the
            // paid state only.
            let mut invoice: Invoice = self.invoices.get(invoice_id).unwrap();
            invoice.receiver.get_token_amount_mut(token_id).state = TokenState::Paid;
            self.invoices.insert(invoice_id, &invoice);

            // Return 1 yoctoNEAR back to a user if `ft_transfer` in `withdraw` fails.
            Promise::new(predecessor_id.clone()).transfer(ONE_YOCTO);
        }
    }

    fn finish_deposit(
        &mut self,
        sender_id: AccountId,
        amount: U128,
        msg: String,
    ) -> PromiseOrValue<U128> {
        let token_id = env::predecessor_account_id();
        self.check_token_if_whitelisted(&token_id);

        let mut invoice_total_amount: u128 = 0;

        for uuid in msg.split('#') {
            let invoice_id = Uuid::from_str(uuid)
                .expect("Incorrect UUID format")
                .into_bytes();

            self.validate_uuid(&invoice_id);
            self.check_if_invoice_exist(&invoice_id);
            let mut invoice: Invoice = self.invoices.get(&invoice_id).unwrap();

            self.check_if_user_exist(&invoice.receiver.id);
            let mut user: User = self.users.get(&invoice.receiver.id).unwrap();

            let mut invoice_token = invoice.receiver.get_token_amount_mut(&token_id);
            self.check_if_invoice_unpaid(&invoice_id, &token_id);

            let user_balance = user
                .balance
                .entry(env::predecessor_account_id())
                .or_insert(U128(0));
            (*user_balance).0 += invoice_token.amount.0;

            invoice_token.state = TokenState::Paid;
            invoice_token.sender_id = Some(sender_id.clone());
            invoice_total_amount += invoice_token.amount.0;

            let invoice = invoice;
            self.invoices.insert(&invoice_id, &invoice);
            self.users.insert(&invoice.receiver.id, &user);
        }

        self.check_if_amount_is_correct(amount.0, invoice_total_amount);

        let fee = amount.0 - invoice_total_amount;

        self.fee_balance.insert(
            &env::predecessor_account_id(),
            &(fee
                + self
                    .fee_balance
                    .get(&env::predecessor_account_id())
                    .unwrap_or(0)),
        );

        // 0 tokens have to be refunded.
        PromiseOrValue::Value(0.into())
    }

    #[payable]
    pub fn near_deposit(&mut self, msg: String) -> PromiseOrValue<U128> {
        let token_id = AccountId::from_str("near.near").unwrap();
        let sender_id = env::predecessor_account_id();
        let deposit_amount = env::attached_deposit();

        let mut invoice_total_amount: u128 = 0;

        for uuid in msg.split('#') {
            let invoice_id = Uuid::from_str(uuid)
                .expect("Incorrect UUID format")
                .into_bytes();

            self.validate_uuid(&invoice_id);
            self.check_if_invoice_exist(&invoice_id);
            let mut invoice: Invoice = self.invoices.get(&invoice_id).unwrap();

            self.check_if_user_exist(&invoice.receiver.id);
            let mut user: User = self.users.get(&invoice.receiver.id).unwrap();

            let mut invoice_token = invoice.receiver.get_token_amount_mut(&token_id);
            self.check_if_invoice_unpaid(&invoice_id, &token_id);

            let user_balance = user
                .balance
                .entry(AccountId::from_str("near.near").unwrap())
                .or_insert(U128(0));
            (*user_balance).0 += invoice_token.amount.0;

            invoice_token.state = TokenState::Paid;
            invoice_token.sender_id = Some(sender_id.clone());
            invoice_total_amount += invoice_token.amount.0;

            let invoice = invoice;
            self.invoices.insert(&invoice_id, &invoice);
            self.users.insert(&invoice.receiver.id, &user);
        }

        self.check_if_amount_is_correct(deposit_amount, invoice_total_amount);

        let fee = deposit_amount - invoice_total_amount;

        self.fee_balance.insert(
            &token_id,
            &(fee
                + self
                    .fee_balance
                    .get(&token_id)
                    .unwrap_or(0)),
        );

        // 0 tokens have to be refunded.
        PromiseOrValue::Value(0.into())
    }

    pub fn version(&self) -> String {
        format!("{}:{}", env!("CARGO_PKG_NAME"), env!("CARGO_PKG_VERSION"))
    }

    pub fn invoice(&self, invoice_id: UuidBytes) -> Option<Invoice> {
        self.invoices.get(&invoice_id)
    }

    pub fn get_invoice(&self, invoice_id: String) -> Option<Invoice> {
        self.invoice(
            Uuid::from_str(&invoice_id)
                .expect("Invalid UUID format")
                .into_bytes(),
        )
    }

    pub fn owner(&self) -> &AccountId {
        &self.owner_id
    }

    pub fn whitelisted_tokens(&self) -> Vec<AccountId> {
        self.white_list.to_vec()
    }

    pub fn user(&self, account_id: &AccountId) -> Option<User> {
        self.users.get(account_id)
    }

    fn assert_owner(&self) {
        assert_eq!(
            &self.owner_id,
            &env::predecessor_account_id(),
            "Not an owner!"
        );
    }

    fn validate_uuid(&self, uuid: &UuidBytes) {
        let uuid: Uuid = Uuid::from_slice(uuid).unwrap();
        assert_eq!(Some(Version::Random), uuid.get_version());
    }

    fn check_if_amount_is_correct(&self, amount: u128, invoice_total_amount: u128) {
        assert_eq!(
            FEE.multiply(invoice_total_amount) + invoice_total_amount,
            amount,
            "Fee is not correct"
        );
    }

    fn check_if_invoice_is_approved_to_withdraw(&self, invoice_id: &UuidBytes) {
        let invoice: Invoice = self.invoices.get(invoice_id).unwrap();
        assert!(
            invoice.is_approved_to_withdraw,
            "Invoice is not approved to withdraw"
        );
    }

    fn check_if_user_exist(&self, user_id: &AccountId) {
        match self.users.get(user_id) {
            Some(_) => {}
            None => env::panic_str("User not found"),
        }
    }

    fn check_if_invoice_not_exist(&self, invoice_id: &UuidBytes) {
        match self.invoices.get(invoice_id) {
            None => {}
            Some(_) => env::panic_str("Invoice already exists"),
        }
    }

    fn check_if_invoice_exist(&self, invoice_id: &UuidBytes) {
        match self.invoices.get(invoice_id) {
            Some(_) => {}
            None => env::panic_str("Invoice not found"),
        }
    }

    fn check_if_invoice_paid(&self, invoice_id: &UuidBytes, token_id: &AccountId) {
        let invoice: Invoice = self.invoices.get(invoice_id).unwrap();
        assert!(
            invoice.receiver.get_token_amount(token_id).state == TokenState::Paid,
            "Invoice is not paid"
        );
    }

    fn check_if_invoice_unpaid(&self, invoice_id: &UuidBytes, token_id: &AccountId) {
        let invoice: Invoice = self.invoices.get(invoice_id).unwrap();
        assert!(
            invoice.receiver.get_token_amount(token_id).state == TokenState::Unpaid,
            "Invoice is already paid"
        );
    }

    fn check_token_if_whitelisted(&self, token_id: &AccountId) {
        assert!(
            self.white_list.contains(token_id),
            "One of the tokens is not whitelisted"
        );
    }

    /// Should only be called by this contract on migration.
    /// This method is called from `upgrade()` method.
    /// For next version upgrades, change this function.
    #[init(ignore_state)]
    #[private]
    pub fn migrate() -> Self {
        let prev: GeekPay = env::state_read().expect("Contract is not initialized");
        prev
    }

    pub fn get_fee_balance(&self, token_id: AccountId) -> Balance {
        assert_eq!(
            env::predecessor_account_id(),
            self.owner_id,
            "Only the contract owner can view the fee balance."
        );

        self.fee_balance.get(&token_id).unwrap_or(0)
    }

    #[payable]
    pub fn withdraw_fees(&mut self, token_id: AccountId, amount: U128) -> PromiseOrValue<()> {
        assert_eq!(
            env::predecessor_account_id(),
            self.owner_id,
            "Only the contract owner can withdraw fees."
        );

        let fee_balance = self.fee_balance.get(&token_id).unwrap_or(0);
        assert!(
            fee_balance >= amount.0,
            "The requested withdrawal amount exceeds the available fee balance."
        );

        let new_fee_balance = fee_balance - amount.0;
        self.fee_balance.insert(&token_id, &new_fee_balance);

        if token_id.as_str() == "near.near" {
            PromiseOrValue::Promise(Promise::new(self.owner_id.clone()).transfer(amount.0))
        } else {
            PromiseOrValue::Promise(
                ext_token::ext(token_id.clone())
                    .with_attached_deposit(ONE_YOCTO)
                    .ft_transfer(self.owner_id.clone(), amount.into(), None)
            )
        }
    }
}

#[no_mangle]
pub fn upgrade() {
    env::setup_panic_hook();

    let contract: GeekPay = env::state_read().expect("Contract is not initialized");
    contract.assert_owner();

    const MIGRATE_METHOD_NAME: &[u8; 7] = b"migrate";
    const UPDATE_GAS_LEFTOVER: Gas = Gas(5_000_000_000_000);

    unsafe {
        // Load code into register 0 result from the input argument if factory call or from promise if callback.
        sys::input(0);
        // Create a promise batch to update current contract with code from register 0.
        let promise_id = sys::promise_batch_create(
            env::current_account_id().as_bytes().len() as u64,
            env::current_account_id().as_bytes().as_ptr() as u64,
        );
        // Deploy the contract code from register 0.
        sys::promise_batch_action_deploy_contract(promise_id, u64::MAX, 0);
        // Call promise to migrate the state.
        // Batched together to fail upgrade if migration fails.
        sys::promise_batch_action_function_call(
            promise_id,
            MIGRATE_METHOD_NAME.len() as u64,
            MIGRATE_METHOD_NAME.as_ptr() as u64,
            0,
            0,
            0,
            (env::prepaid_gas() - env::used_gas() - UPDATE_GAS_LEFTOVER).0,
        );
        sys::promise_return(promise_id);
    }
}

#[near_bindgen]
impl FungibleTokenReceiver for GeekPay {
    /// Callback on receiving tokens by this contract.
    fn ft_on_transfer(
        &mut self,
        sender_id: AccountId,
        amount: U128,
        msg: String,
    ) -> PromiseOrValue<U128> {
        self.finish_deposit(sender_id, amount, msg)
    }
}
