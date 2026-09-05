import { Router } from 'express';
import { schedule, listScheduled, listSent, getById, search } from '../controllers/emailController';
import { requireAuth } from '../middleware/requireAuth';

const r = Router();
r.use(requireAuth);
r.post('/schedule', schedule);
r.get('/scheduled', listScheduled);
r.get('/sent', listSent);
r.get('/search', search);
r.get('/:id', getById);
export default r;
