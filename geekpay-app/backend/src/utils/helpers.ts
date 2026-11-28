import * as https from 'https';
import { ProtocolEnumType, WalletAccountBalanceToken } from '../entities/model.entity';
import type User from '../entities/user.entity';
import type Invoice from '../entities/invoice.entity';
import config from 'config';
import { type Request } from 'express';

export const INTERNAL_SERVER_ERROR = 'Internal server error';

export const addOrSubtractDays = (startingDate: Date, number: number, add = false) => {
  if (add) {
    return new Date(new Date().setDate(startingDate.getDate() + number));
  }

  return new Date(new Date().setDate(startingDate.getDate() - number));
};

export const addOrSubtractMonth = (startingDate: Date, number: number, add = false) => {
  if (add) {
    return new Date(new Date().setMonth(startingDate.getMonth() + number));
  }

  return new Date(new Date().setMonth(startingDate.getMonth() - number));
};

export const getProtocolByToken = (token: WalletAccountBalanceToken) => {
  switch (token) {
    case WalletAccountBalanceToken.NEAR:
    case WalletAccountBalanceToken.WRAP_NEAR:
    case WalletAccountBalanceToken.WRAP_NEAR_TESTNET:
    case WalletAccountBalanceToken.NEAR_USDT:
    case WalletAccountBalanceToken.NEAR_USDT_TESTNET:
    case WalletAccountBalanceToken.NEAR_USDTT:
    case WalletAccountBalanceToken.NEAR_USDTT_TESTNET:
    case WalletAccountBalanceToken.NEAR_USDC:
    case WalletAccountBalanceToken.NEAR_USDC_TESTNET:
    case WalletAccountBalanceToken.USD_NEAR:
      return ProtocolEnumType.NEAR;
    case WalletAccountBalanceToken.TRON:
    case WalletAccountBalanceToken.TRON_NILE:
    case WalletAccountBalanceToken.TRON_USDT:
    case WalletAccountBalanceToken.TRON_USDT_NILE:
    case WalletAccountBalanceToken.TRON_USDT_NILE_2:
      return ProtocolEnumType.TRON;
    case WalletAccountBalanceToken.BSC_USDT:
    case WalletAccountBalanceToken.BSC_USDT_TESTNET:
    case WalletAccountBalanceToken.BSC_USDC:
    case WalletAccountBalanceToken.BSC_USDC_TESTNET:
    case WalletAccountBalanceToken.BSC_BUSD:
    case WalletAccountBalanceToken.BSC_BUSD_TESTNET:
      return ProtocolEnumType.BSC;
    case WalletAccountBalanceToken.POLYGON_USDT:
    case WalletAccountBalanceToken.POLYGON_USDT_TESTNET:
    case WalletAccountBalanceToken.POLYGON_USDC:
    case WalletAccountBalanceToken.POLYGON_USDC_TESTNET:
    case WalletAccountBalanceToken.POLYGON_BUSD:
    case WalletAccountBalanceToken.POLYGON_BUSD_TESTNET:
      return ProtocolEnumType.POLYGON;
    default:
      return ProtocolEnumType.ETH;
  }
};

export function getTokensByProtocol(protocol: ProtocolEnumType) {
  switch (protocol) {
    case ProtocolEnumType.NEAR:
      return [
        WalletAccountBalanceToken.NEAR,
        WalletAccountBalanceToken.WRAP_NEAR,
        WalletAccountBalanceToken.WRAP_NEAR_TESTNET,
        WalletAccountBalanceToken.NEAR_USDC,
        WalletAccountBalanceToken.NEAR_USDC_TESTNET,
        WalletAccountBalanceToken.NEAR_USDT,
        WalletAccountBalanceToken.NEAR_USDT_TESTNET,
        WalletAccountBalanceToken.NEAR_USDTT,
        WalletAccountBalanceToken.NEAR_USDTT_TESTNET,
        WalletAccountBalanceToken.USD_NEAR,
      ];
    case ProtocolEnumType.TRON:
      return [
        WalletAccountBalanceToken.TRON,
        WalletAccountBalanceToken.TRON_NILE,
        WalletAccountBalanceToken.TRON_USDT,
        WalletAccountBalanceToken.TRON_USDT_NILE,
        WalletAccountBalanceToken.TRON_USDT_NILE_2,
      ];
    case ProtocolEnumType.BSC:
      return [
        WalletAccountBalanceToken.BSC_BUSD,
        WalletAccountBalanceToken.BSC_BUSD_TESTNET,
        WalletAccountBalanceToken.BSC_USDT,
        WalletAccountBalanceToken.BSC_USDT_TESTNET,
        WalletAccountBalanceToken.BSC_USDC,
        WalletAccountBalanceToken.BSC_USDC_TESTNET,
      ];
    case ProtocolEnumType.POLYGON:
      return [
        WalletAccountBalanceToken.POLYGON_BUSD,
        WalletAccountBalanceToken.POLYGON_BUSD_TESTNET,
        WalletAccountBalanceToken.POLYGON_USDT,
        WalletAccountBalanceToken.POLYGON_USDT_TESTNET,
        WalletAccountBalanceToken.POLYGON_USDC,
        WalletAccountBalanceToken.POLYGON_USDC_TESTNET,
      ];
    default:
      return [
        WalletAccountBalanceToken.ETH,
        WalletAccountBalanceToken.ETH_SEPOLIA,
        WalletAccountBalanceToken.ETH_USDC,
        WalletAccountBalanceToken.ETH_USDT_SEPOLIA,
        WalletAccountBalanceToken.ETH_USDT,
        WalletAccountBalanceToken.ETH_USDT_SEPOLIA,
        WalletAccountBalanceToken.ETH_BUSD,
        WalletAccountBalanceToken.ETH_BUSD_SEPOLIA,
        WalletAccountBalanceToken.ETH_GUSD,
        WalletAccountBalanceToken.ETH_GUSD_SEPOLIA,
      ];
  }
}

export const getProtocolCurrency = (protocol: ProtocolEnumType) => {
  switch (protocol) {
    case ProtocolEnumType.POLYGON:
      return 'MATIC';
    case ProtocolEnumType.BSC:
      return 'BNB';
    case ProtocolEnumType.TRON:
      return 'TRX';
    default:
      return protocol.toUpperCase();
  }
};

export const getCustomerRecipientTitle = (user: User) => {
  if (user.team?.name) {
    return user.team.name;
  }

  return `${user.name ?? ''} ${
    user.role === 'contractor' ? user.surname ?? '' : ''
  }`;
};

export enum TokenSymbols {
  NEAR_USDTT = 'USDT',
  NEAR_USDT = 'USDT.e',
  NEAR_USDC = 'USDC.e',
  WRAPPED_NEAR = 'wNEAR',
  NEAR = 'NEAR',
  USD = 'USD',
  ETH = 'WETH',
  USDC = 'USDC',
  USDT = 'USDT',
  BUSD = 'BUSD',
  GUSD = 'GUSD',
  TRON = 'WTRX',
}

export const tokenSymbols = {
  [WalletAccountBalanceToken.USD_NEAR]: TokenSymbols.USD,
  [WalletAccountBalanceToken.NEAR_USDTT]: TokenSymbols.NEAR_USDTT,
  [WalletAccountBalanceToken.NEAR_USDTT_TESTNET]: TokenSymbols.NEAR_USDTT,
  [WalletAccountBalanceToken.NEAR_USDT]: TokenSymbols.NEAR_USDT,
  [WalletAccountBalanceToken.NEAR_USDT_TESTNET]: TokenSymbols.NEAR_USDT,
  [WalletAccountBalanceToken.NEAR_USDC]: TokenSymbols.NEAR_USDC,
  [WalletAccountBalanceToken.NEAR_USDC_TESTNET]: TokenSymbols.NEAR_USDC,
  [WalletAccountBalanceToken.WRAP_NEAR]: TokenSymbols.WRAPPED_NEAR,
  [WalletAccountBalanceToken.WRAP_NEAR_TESTNET]: TokenSymbols.WRAPPED_NEAR,
  [WalletAccountBalanceToken.NEAR]: TokenSymbols.NEAR,
  [WalletAccountBalanceToken.ETH]: TokenSymbols.ETH,
  [WalletAccountBalanceToken.ETH_SEPOLIA]: TokenSymbols.ETH,
  [WalletAccountBalanceToken.ETH_USDC]: TokenSymbols.USDC,
  [WalletAccountBalanceToken.ETH_USDC_SEPOLIA]: TokenSymbols.USDC,
  [WalletAccountBalanceToken.ETH_USDT]: TokenSymbols.USDT,
  [WalletAccountBalanceToken.ETH_USDT_SEPOLIA]: TokenSymbols.USDT,
  [WalletAccountBalanceToken.ETH_BUSD]: TokenSymbols.BUSD,
  [WalletAccountBalanceToken.ETH_BUSD_SEPOLIA]: TokenSymbols.BUSD,
  [WalletAccountBalanceToken.ETH_GUSD]: TokenSymbols.GUSD,
  [WalletAccountBalanceToken.ETH_GUSD_SEPOLIA]: TokenSymbols.GUSD,
  [WalletAccountBalanceToken.TRON]: TokenSymbols.TRON,
  [WalletAccountBalanceToken.TRON_NILE]: TokenSymbols.TRON,
  [WalletAccountBalanceToken.TRON_USDT]: TokenSymbols.USDT,
  [WalletAccountBalanceToken.TRON_USDT_NILE]: TokenSymbols.USDT,
  [WalletAccountBalanceToken.TRON_USDT_NILE_2]: TokenSymbols.USDT,
  [WalletAccountBalanceToken.BSC_USDT]: TokenSymbols.USDT,
  [WalletAccountBalanceToken.BSC_USDT_TESTNET]: TokenSymbols.USDT,
  [WalletAccountBalanceToken.BSC_USDC]: TokenSymbols.USDC,
  [WalletAccountBalanceToken.BSC_USDC_TESTNET]: TokenSymbols.USDC,
  [WalletAccountBalanceToken.BSC_BUSD]: TokenSymbols.BUSD,
  [WalletAccountBalanceToken.BSC_BUSD_TESTNET]: TokenSymbols.BUSD,
  [WalletAccountBalanceToken.POLYGON_USDT]: TokenSymbols.USDT,
  [WalletAccountBalanceToken.POLYGON_USDT_TESTNET]: TokenSymbols.USDT,
  [WalletAccountBalanceToken.POLYGON_USDC]: TokenSymbols.USDC,
  [WalletAccountBalanceToken.POLYGON_USDC_TESTNET]: TokenSymbols.USDC,
  [WalletAccountBalanceToken.POLYGON_BUSD]: TokenSymbols.BUSD,
  [WalletAccountBalanceToken.POLYGON_BUSD_TESTNET]: TokenSymbols.BUSD,
};

export async function getRequest(url: string, headers?: Record<string, string>) {
  return new Promise((resolve, reject) => {
    const req = https.request(url, { headers }, res => {
      res.setEncoding('utf8');
      let responseBody = '';

      res.on('data', chunk => {
        // eslint-disable-next-line @typescript-eslint/restrict-plus-operands
        responseBody += chunk;
      });

      res.on('end', () => {
        resolve(JSON.parse(responseBody));
      });
    });

    req.on('error', err => {
      reject(err);
    });

    req.end();
  });
}

export const getTransactionSiteByProtocol = (protocol: ProtocolEnumType) => {
  switch (protocol) {
    case ProtocolEnumType.TRON:
      return config.get<string>('tronTransactionsSite');
    case ProtocolEnumType.ETH:
      return config.get<string>('ethTransactionsSite');
    case ProtocolEnumType.BSC:
      return config.get<string>('bscTransactionsSite');
    case ProtocolEnumType.POLYGON:
      return config.get<string>('polygonTransactionsSite');
    default:
      return config.get<string>('nearTransactionsSite');
  }
};

export const getCustomInvoiceId = (invoice: Invoice) => invoice.custom_invoice_id ?? invoice.invoice_id;

export const ERC20Protocols = [
  ProtocolEnumType.ETH,
  ProtocolEnumType.BSC,
  ProtocolEnumType.POLYGON,
];

export const sendGtagEvent = (req: Request, name: string, params: Record<string, string> = {}) => {
  try {
    if (!req.cookies?._ga) {
      return;
    }

    const client_id = (req.cookies?._ga ?? '').split('.').slice(-2).join('.');

    if (!client_id) {
      return;
    }

    const gMid = config.get<string>('gaMeasurementId');
    const gApiSecret = config.get<string>('gaApiSecret');

    if (!gMid || !gApiSecret) {
      return;
    }

    const options = {
      path: `/mp/collect?measurement_id=${gMid}&api_secret=${gApiSecret}`,
      hostname: 'www.google-analytics.com',
      method: 'POST',
      port: 443,
    };

    const gaRequest = https.request(options, res => {
      console.log('[sendGtagEvent] response status', res.statusCode);

      res.on('data', chunk => {
        console.log('[sendGtagEvent] response body chunk', chunk);
      });
    });

    gaRequest.write(JSON.stringify({
      client_id,
      events: [{
        name,
        params,
      }],
    }));

    gaRequest.on('error', e => {
      console.error('[sendGtagEvent] error', e);
    });

    gaRequest.end();
  } catch (e) {
    console.error('[sendGtagEvent] error', e);
  }
};

// Bounded parallelism for batch work: at most `size` calls in flight at once, so a large
// batch cannot fire hundreds of concurrent requests or queries.
export const mapInChunks = async <T, R>(
  items: T[],
  size: number,
  fn: (item: T) => Promise<R>,
): Promise<R[]> => {
  const results: R[] = [];
  for (let i = 0; i < items.length; i += size) {
    results.push(...await Promise.all(items.slice(i, i + size).map(fn)));
  }

  return results;
};
