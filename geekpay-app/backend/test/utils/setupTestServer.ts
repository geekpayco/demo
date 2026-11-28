import { config as envConfig } from 'dotenv';

envConfig();

import config from 'config';
import type http from 'http';
import supertest from 'supertest';
import { AppDataSource } from '../../src/utils/data-source';
import appPromise from '../../src/app';
import { type Application } from 'express';

const port = config.get<number>('testPort');

let appMock: supertest.SuperTest<supertest.Test>;
let app: Application | void;
let server: http.Server;

const setupTestServer = () => {
  beforeAll(async () => {
    app = await appPromise;

    server = app!.listen(port);

    appMock = supertest(app);
  });
  afterAll(async () => {
    await AppDataSource.destroy();
    server.close();
  });
};

export { appMock, app, setupTestServer };
