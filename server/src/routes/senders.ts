import { Router } from 'express';
import { listSenders, createSender } from '../controllers/senderController';
import { requireAuth } from '../middleware/requireAuth';

const r = Router();
r.use(requireAuth);
r.get('/', listSenders);
r.post('/', createSender);
export default r;
