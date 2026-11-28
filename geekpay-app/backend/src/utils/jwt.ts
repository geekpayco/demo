import config from 'config';
import jwt, { type SignOptions } from 'jsonwebtoken';

export const signJwt = (
  payload: Record<string, unknown>,
  keyName: 'accessTokenPrivateKey',
  options: SignOptions,
) => {
  const privateKey = Buffer.from(
    config.get<string>(keyName),
  ).toString('utf-8');
  return jwt.sign(payload, privateKey, {
    ...(options && options),
    algorithm: 'RS256',
  });
};

export const verifyJwt = <T>(
  token: string,
  keyName: 'accessTokenPublicKey',
): T | undefined => {
  try {
    const publicKey = Buffer.from(
      config.get<string>(keyName),
    ).toString('utf-8');

    return jwt.verify(token, publicKey) as T;
  } catch (error) {

  }
};
