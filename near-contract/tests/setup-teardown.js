'use strict';
const nearAPI = require('near-api-js');
const BN = require('bn.js');
const fs = require('fs').promises;
const portUsed = require('port-used');

process.env.NEAR_NO_LOGS = 'defined';

const port = process.env.SANDBOX_PORT || 3030;

const config = {
  networkId: 'sandbox',
  domain: '0.0.0.0',
  port: port,
  keyPath: '/tmp/near-geekpay-test-sandbox/validator_key.json',
  contractPath: './target/wasm32-unknown-unknown/release/geekpay.wasm',
  tokenPath: './tests/token.wasm',
  amount: new BN('300000000000000000000000000', 10), // 26 digits, 300 NEAR
  masterId: 'test.near',
  contractId: 'geekpay.test.near',
  clientId: 'client.test.near',
  aliceId: 'alice.test.near',
  usdtId: 'usdt.test.near',
  usdcId: 'usdc.test.near',
};

const contractMethods = {
  viewMethods: [
    'version',
    'owner',
    'whitelisted_tokens',
    'invoice',
    'get_invoice',
    'user',
  ],
  changeMethods: [
    'new',
    'add_token_to_whitelist',
    'remove_token_from_whitelist',
    'register_user',
    'create_invoice',
    'approve_invoice_to_withdraw',
    'withdraw',
    'rollback',
  ],
};

const tokenMethods = {
  viewMethods: ['ft_balance_of'],
  changeMethods: ['new', 'mint', 'ft_transfer', 'ft_transfer_call'],
};

async function sandboxSetup() {
  portUsed.check(config.port, config.domain).then(
    (inUse) => {
      if (!inUse) {
        throw new Error('Run sandbox first: `npm run sandbox:test`!');
      }
    },
    (err) => {
      console.error('Error on check:', err.message);
    }
  );

  const keyFile = require(config.keyPath);
  const privKey = nearAPI.utils.KeyPair.fromString(keyFile.secret_key);
  const pubKey = nearAPI.utils.PublicKey.fromString(keyFile.public_key);

  const keyStore = new nearAPI.keyStores.InMemoryKeyStore();
  keyStore.setKey(config.networkId, config.masterId, privKey);

  const near = await nearAPI.connect({
    keyStore,
    networkId: config.networkId,
    nodeUrl: 'http://' + config.domain + ':' + config.port,
  });

  // Setup a global test context before anything else failed.
  global.near = near;

  let masterAccount = new nearAPI.Account(near.connection, config.masterId);

  // Create test accounts.
  await masterAccount.createAccount(config.contractId, pubKey, config.amount);
  await masterAccount.createAccount(config.clientId, pubKey, config.amount);
  await masterAccount.createAccount(config.aliceId, pubKey, config.amount);
  await masterAccount.createAccount(config.usdtId, pubKey, config.amount);
  await masterAccount.createAccount(config.usdcId, pubKey, config.amount);
  keyStore.setKey(config.networkId, config.contractId, privKey);
  keyStore.setKey(config.networkId, config.clientId, privKey);
  keyStore.setKey(config.networkId, config.aliceId, privKey);
  keyStore.setKey(config.networkId, config.usdtId, privKey);
  keyStore.setKey(config.networkId, config.usdcId, privKey);

  // Deploy the main factory contract.
  const wasm = await fs.readFile(config.contractPath);
  const geekpayAccount = new nearAPI.Account(
    near.connection,
    config.contractId
  );
  await geekpayAccount.deployContract(wasm);

  // Initialize the contract.
  const geekpay = new nearAPI.Contract(
    geekpayAccount,
    config.contractId,
    contractMethods
  );
  await geekpay.new({
    args: {
      owner_id: config.contractId,
    },
  });

  // Initialize other accounts connected to the contract for all test cases.
  const aliceAccount = new nearAPI.Account(near.connection, config.aliceId);
  const alice = new nearAPI.Contract(
    aliceAccount,
    config.contractId,
    contractMethods
  );
  const clientAccount = new nearAPI.Account(near.connection, config.clientId);
  const client = new nearAPI.Contract(
    clientAccount,
    config.contractId,
    contractMethods
  );

  const tokenWasm = await fs.readFile(config.tokenPath);

  // Deploy USDT.
  const usdtAccount = new nearAPI.Account(near.connection, config.usdtId);
  await usdtAccount.deployContract(tokenWasm);
  const usdt = new nearAPI.Contract(usdtAccount, config.usdtId, tokenMethods);
  const usdtClient = new nearAPI.Contract(
    clientAccount,
    config.usdtId,
    tokenMethods
  );

  await usdt.new({ args: {} });

  // Mint some tokens for all accounts.
  await usdt.mint({
    args: { account_id: config.clientId, amount: '10000000' },
  });

  await usdt.mint({
    args: { account_id: config.contractId, amount: '1000000' },
  });

  await usdt.mint({
    args: { account_id: config.aliceId, amount: '1000000' },
  });

  // Deploy USDC.
  const usdcAccount = new nearAPI.Account(near.connection, config.usdcId);
  await usdcAccount.deployContract(tokenWasm);
  const usdc = new nearAPI.Contract(usdcAccount, config.usdcId, tokenMethods);
  const usdcClient = new nearAPI.Contract(
    clientAccount,
    config.usdcId,
    tokenMethods
  );

  await usdc.new({ args: {} });

  // Mint some tokens for all accounts.
  await usdc.mint({
    args: { account_id: config.clientId, amount: '10000000' },
  });

  await usdc.mint({
    args: { account_id: config.contractId, amount: '1000000' },
  });

  await usdc.mint({
    args: { account_id: config.aliceId, amount: '1000000' },
  });

  // Setup a global test context.
  global.ownerId = config.contractId;
  global.contractId = config.contractId;
  global.geekpayAccount = geekpayAccount;
  global.geekpay = geekpay;
  global.clientId = config.clientId;
  global.clientAccount = clientAccount;
  global.client = client;
  global.aliceId = config.aliceId;
  global.aliceAccount = aliceAccount;
  global.alice = alice;
  global.usdtId = config.usdtId;
  global.usdt = usdt;
  global.usdtClient = usdtClient;
  global.usdcId = config.usdcId;
  global.usdc = usdc;
  global.usdcClient = usdcClient;
}

async function sandboxTeardown() {}

module.exports = { config, sandboxSetup, sandboxTeardown };

module.exports.mochaHooks = {
  beforeAll: async function () {
    this.timeout(50000);
    await sandboxSetup();
  },
  afterAll: async function () {
    this.timeout(10000);
    await sandboxTeardown();
  },
};
