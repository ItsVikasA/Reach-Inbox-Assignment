import { Router } from 'express';
import { health } from '../controllers/healthController';

const r = Router();
r.get('/', health);
export default r;
