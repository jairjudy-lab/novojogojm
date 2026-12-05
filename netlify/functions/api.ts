import express from 'express';
import serverless from 'serverless-http';
import {createApiRouter} from '../../server/apiApp.ts';

const app = express();
app.set('trust proxy', 1);
app.use('/.netlify/functions/api', createApiRouter());
app.use('/api', createApiRouter());

export const handler = serverless(app);
