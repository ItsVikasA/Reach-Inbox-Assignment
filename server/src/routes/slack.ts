import { Router } from 'express';
import { connect, callback, status, disconnect } from '../controllers/slackController';
import { requireAuth } from '../middleware/requireAuth';

const r = Router();
r.get('/connect', requireAuth, connect);
r.get('/callback', callback);
r.get('/status', requireAuth, status);
r.post('/disconnect', requireAuth, disconnect);
export default r;
