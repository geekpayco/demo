'use strict';

const uuid = require('uuid');
const chai = require('chai');
chai.use(require('chai-as-promised'));
const expect = chai.expect;

const ONE_YOCTO = '1';
const GAS_FOR_CALL = '200000000000000'; // 200 TGas

describe('Smoke Test', function () {
  it('should get a version', async () => {
    expect(await global.alice.version()).match(/0\..\../);
  });

  it('should get an owner', async () => {
    expect(await global.alice.owner(), global.ownerId);
  });
});

describe('Owner', function () {
  this.timeout(15000);

  it('Should be able to whitelist tokens', async function () {
    await expect(
      global.geekpay.add_token_to_whitelist({
        args: { token_id: global.usdtId },
      })
    ).not.to.be.rejected;

    await expect(global.geekpay.whitelisted_tokens()).to.eventually.deep.equal([
      global.usdtId,
    ]);

    await expect(
      global.geekpay.remove_token_from_whitelist({
        args: { token_id: global.usdtId },
      })
    ).not.to.be.rejected;

    await expect(global.geekpay.whitelisted_tokens()).to.eventually.deep.equal(
      []
    );
  });

  it('Should be able to register a user', async function () {
    await expect(
      global.geekpay.register_user({
        args: { account_id: global.aliceId },
      })
    ).not.to.be.rejected;
  });

  it('Should be able to create and approve an invoice', async function () {
    const invoice_id = new Array(16);
    uuid.v4({}, invoice_id);

    let receiver = {
      id: global.aliceId,
      balance: [{ token_id: global.usdtId, amount: '1000000' }],
    };

    await global.geekpay.add_token_to_whitelist({
      args: { token_id: global.usdtId },
    });

    await expect(
      global.geekpay.create_invoice({ args: { invoice_id, receiver } })
    ).not.to.be.rejected;

    await expect(
      global.geekpay.approve_invoice_to_withdraw({
        args: { invoice_id },
      })
    ).not.to.be.rejected;
  });

  it('Should NOT create an invalid invoice', async function () {
    const invoice_id = new Array(16);
    uuid.v4({}, invoice_id);

    let receiver = {
      id: 'anonymous.test.near',
      balance: [
        { token_id: 'token1.test.near', amount: '1000000' },
        { token_id: 'token1.test.near', amount: '2000000' },
      ],
    };

    await expect(
      global.geekpay.create_invoice({ args: { invoice_id, receiver } })
    ).to.be.rejectedWith('User not found');

    await expect(
      global.geekpay.register_user({
        args: { account_id: 'anonymous.test.near' },
      })
    ).not.to.be.rejected;

    await expect(
      global.geekpay.create_invoice({ args: { invoice_id, receiver } })
    ).to.be.rejectedWith('One of the tokens is not whitelisted');

    await expect(
      global.geekpay.add_token_to_whitelist({
        args: { token_id: 'token1.test.near' },
      })
    ).not.to.be.rejected;

    await expect(
      global.geekpay.create_invoice({ args: { invoice_id, receiver } })
    ).to.be.rejectedWith('Duplicate tokens');

    receiver.balance.pop();

    await expect(
      global.geekpay.create_invoice({ args: { invoice_id, receiver } })
    ).not.to.be.rejected;

    await expect(
      global.geekpay.create_invoice({ args: { invoice_id, receiver } })
    ).to.be.rejectedWith('Invoice already exists');
  });
});

describe('Client', function () {
  this.timeout(25000);

  before(async () => {
    await global.geekpay.add_token_to_whitelist({
      args: { token_id: global.usdtId },
    });

    await global.geekpay
      .register_user({
        args: { account_id: global.aliceId },
      })
      .catch((err) => {
        expect(err.toString()).to.match(/User already exists/);
      });
  });

  it('Should be able to deposit an invoice', async function () {
    const invoice_uuid = uuid.v4();
    const invoice_id = Array.from(uuid.parse(invoice_uuid));

    let receiver = {
      id: global.aliceId,
      balance: [{ token_id: global.usdtId, amount: '1000000' }],
    };

    await global.geekpay.create_invoice({ args: { invoice_id, receiver } });

    await global.geekpay.approve_invoice_to_withdraw({
      args: { invoice_id },
    });

    // It must FAIL depositing without a fee.
    await expect(
      global.usdtClient.ft_transfer_call({
        args: {
          receiver_id: global.contractId,
          amount: '1000000',
          msg: invoice_uuid,
        },
        amount: ONE_YOCTO,
        gas: GAS_FOR_CALL,
      })
    ).to.eventually.equal('0');

    const invoiceBefore = await global.geekpay.invoice({ invoice_id });
    expect(invoiceBefore.receiver.balance[0].state).to.equal('Unpaid');
    expect(invoiceBefore.receiver.balance[0].sender_id).to.equal(null);

    // Success.
    await expect(
      global.usdtClient.ft_transfer_call({
        args: {
          receiver_id: global.contractId,
          amount: '1001000',
          msg: invoice_uuid,
        },
        amount: ONE_YOCTO,
        gas: GAS_FOR_CALL,
      })
    ).to.eventually.equal('1001000');

    const invoiceAfter = await global.geekpay.invoice({ invoice_id });
    expect(invoiceAfter.receiver.balance[0].state).to.equal('Paid');
    expect(invoiceAfter.receiver.balance[0].sender_id).to.equal(
      global.clientId
    );

    // The 2nd deposit must fail (ft_transfer_call returns a transferred amount).
    await expect(
      global.usdtClient.ft_transfer_call({
        args: {
          receiver_id: global.contractId,
          amount: '1001000',
          msg: invoice_uuid,
        },
        amount: ONE_YOCTO,
        gas: GAS_FOR_CALL,
      })
    ).to.eventually.equal('0');
  });

  it('Should be able to withdraw from invoice back (rollback)', async function () {
    const invoice_uuid = uuid.v4();
    const invoice_id = Array.from(uuid.parse(invoice_uuid));

    let receiver = {
      id: global.aliceId,
      balance: [{ token_id: global.usdtId, amount: '1000000' }],
    };

    await global.geekpay.create_invoice({ args: { invoice_id, receiver } });

    // Fail to rollback unpaid.
    await expect(
      global.alice.rollback({
        args: { invoice_id, token_id: global.usdtId },
        amount: ONE_YOCTO,
        gas: GAS_FOR_CALL,
      })
    ).to.be.rejectedWith(/not paid/);

    // Success.
    await expect(
      global.usdtClient.ft_transfer_call({
        args: {
          receiver_id: global.contractId,
          amount: '1001000',
          msg: invoice_uuid,
        },
        amount: ONE_YOCTO,
        gas: GAS_FOR_CALL,
      })
    ).to.eventually.equal('1001000');

    // The 2nd deposit must fail (ft_transfer_call returns a transferred amount).
    await expect(
      global.usdtClient.ft_transfer_call({
        args: {
          receiver_id: global.contractId,
          amount: '1001000',
          msg: invoice_uuid,
        },
        amount: ONE_YOCTO,
        gas: GAS_FOR_CALL,
      })
    ).to.eventually.equal('0');

    // Invalid receiver (not a sender).
    await expect(
      global.alice.rollback({
        args: { invoice_id, token_id: global.usdtId },
        amount: ONE_YOCTO,
        gas: GAS_FOR_CALL,
      })
    ).to.be.rejectedWith(/Rollback not allowed/);

    const balanceBefore = await global.usdt.ft_balance_of({
      account_id: global.clientId,
    });

    // A proper receiver (a sender).
    await expect(
      global.client.rollback({
        args: { invoice_id, token_id: global.usdtId },
        amount: ONE_YOCTO,
        gas: GAS_FOR_CALL,
      })
    ).not.to.be.rejected;

    const balanceAfter = await global.usdt.ft_balance_of({
      account_id: global.clientId,
    });

    // Returns the invoice amount without fee.
    expect(parseInt(balanceAfter) - parseInt(balanceBefore)).to.equal(1000000);

    // Pass.
    await expect(
      global.usdtClient.ft_transfer_call({
        args: {
          receiver_id: global.contractId,
          amount: '1001000',
          msg: invoice_uuid,
        },
        amount: ONE_YOCTO,
        gas: GAS_FOR_CALL,
      })
    ).to.eventually.equal('1001000');
  });
});

describe('Contractor (user)', function () {
  this.timeout(25000);

  before(async () => {
    await global.geekpay.add_token_to_whitelist({
      args: { token_id: global.usdtId },
    });

    await global.geekpay.add_token_to_whitelist({
      args: { token_id: global.usdcId },
    });

    await global.geekpay
      .register_user({
        args: { account_id: global.aliceId },
      })
      .catch((err) => {
        expect(err.toString()).to.match(/User already exists/);
      });
  });

  it('Should be able to withdraw an invoice (only once)', async function () {
    const invoice_uuid = uuid.v4();
    const invoice_id = Array.from(uuid.parse(invoice_uuid));

    let receiver = {
      id: global.aliceId,
      balance: [{ token_id: global.usdtId, amount: '1000000' }],
    };

    await global.geekpay.create_invoice({ args: { invoice_id, receiver } });

    await global.geekpay.approve_invoice_to_withdraw({
      args: { invoice_id },
    });

    await expect(
      global.usdtClient.ft_transfer_call({
        args: {
          receiver_id: global.contractId,
          amount: '1001000',
          msg: invoice_uuid,
        },
        amount: ONE_YOCTO,
        gas: GAS_FOR_CALL,
      })
    ).to.eventually.equal('1001000');

    const balanceBefore = await global.usdt.ft_balance_of({
      account_id: global.aliceId,
    });

    // Invalid receiver.
    await expect(
      global.geekpay.withdraw({
        args: { invoice_id, token_id: global.usdtId },
        amount: ONE_YOCTO,
        gas: GAS_FOR_CALL,
      })
    ).to.be.rejected;

    // A proper receiver.
    await expect(
      global.alice.withdraw({
        args: { invoice_id, token_id: global.usdtId },
        amount: ONE_YOCTO,
        gas: GAS_FOR_CALL,
      })
    ).not.to.be.rejected;

    const balanceAfter = await global.usdt.ft_balance_of({
      account_id: global.aliceId,
    });

    expect(parseInt(balanceAfter) - parseInt(balanceBefore)).to.equal(1000000);

    // Should NOT be able to withdraw twice.
    await expect(
      global.alice.withdraw({
        args: { invoice_id, token_id: global.usdtId },
        amount: ONE_YOCTO,
        gas: GAS_FOR_CALL,
      })
    ).to.be.rejected;
  });

  it('Should be able to withdraw an invoice with 2 tokens', async function () {
    const invoice_uuid = uuid.v4();
    const invoice_id = Array.from(uuid.parse(invoice_uuid));

    let receiver = {
      id: global.aliceId,
      balance: [
        { token_id: global.usdtId, amount: '1000000' },
        { token_id: global.usdcId, amount: '1000000' },
      ],
    };

    await global.geekpay.create_invoice({ args: { invoice_id, receiver } });

    await global.geekpay.approve_invoice_to_withdraw({
      args: { invoice_id },
    });

    await expect(
      global.usdtClient.ft_transfer_call({
        args: {
          receiver_id: global.contractId,
          amount: '1001000',
          msg: invoice_uuid,
        },
        amount: ONE_YOCTO,
        gas: GAS_FOR_CALL,
      })
    ).to.eventually.equal('1001000');

    await expect(
      global.usdcClient.ft_transfer_call({
        args: {
          receiver_id: global.contractId,
          amount: '1001000',
          msg: invoice_uuid,
        },
        amount: ONE_YOCTO,
        gas: GAS_FOR_CALL,
      })
    ).to.eventually.equal('1001000');

    const usdtBefore = await global.usdt.ft_balance_of({
      account_id: global.aliceId,
    });

    const usdcBefore = await global.usdc.ft_balance_of({
      account_id: global.aliceId,
    });

    const user = await global.geekpay.user({ account_id: global.aliceId });
    expect(user.balance[global.usdcId]).to.equal('1000000');

    await expect(
      global.alice.withdraw({
        args: { invoice_id, token_id: global.usdtId },
        amount: ONE_YOCTO,
        gas: GAS_FOR_CALL,
      })
    ).not.to.be.rejected;

    await expect(
      global.alice.withdraw({
        args: { invoice_id, token_id: global.usdcId },
        amount: ONE_YOCTO,
        gas: GAS_FOR_CALL,
      })
    ).not.to.be.rejected;

    const usdtAfter = await global.usdt.ft_balance_of({
      account_id: global.aliceId,
    });

    const usdcAfter = await global.usdc.ft_balance_of({
      account_id: global.aliceId,
    });

    expect(parseInt(usdtAfter) - parseInt(usdtBefore)).to.equal(1000000);
    expect(parseInt(usdcAfter) - parseInt(usdcBefore)).to.equal(1000000);

    const invoiceAfter = await global.geekpay.get_invoice({
      invoice_id: invoice_uuid,
    });
    expect(invoiceAfter.receiver.balance[0].state).to.equal('Withdrawn');
    expect(invoiceAfter.receiver.balance[1].state).to.equal('Withdrawn');
    expect(invoiceAfter.receiver.balance[0].sender_id).to.equal(
      global.clientId
    );
    expect(invoiceAfter.receiver.balance[1].sender_id).to.equal(
      global.clientId
    );

    const userAfter = await global.geekpay.user({ account_id: global.aliceId });
    expect(userAfter.balance[global.usdcId]).to.equal('0');

    // Should not be able to withdraw twice.
    await expect(
      global.alice.withdraw({
        args: { invoice_id, token_id: global.usdcId },
        amount: ONE_YOCTO,
        gas: GAS_FOR_CALL,
      })
    ).to.be.rejected;
  });
});
