import { Router } from 'express';
import { googleLogin, googleCallback, me, logout } from '../controllers/authController';
import { requireAuth } from '../middleware/requireAuth';

const r = Router();
r.get('/google', googleLogin);
r.get('/google/callback', googleCallback);
r.get('/me', requireAuth, me);
r.post('/logout', logout);
export default r;
