import { validationResult } from 'express-validator';

/**
 * Sends 400 { error, fields } when express-validator rules fail.
 * `fields` maps each field to its first message so the form can show it beside the input.
 */
export function validate(req, res, next) {
  const result = validationResult(req);
  if (result.isEmpty()) return next();
  const fields = {};
  for (const err of result.array()) {
    if (err.path && !fields[err.path]) fields[err.path] = err.msg;
  }
  return res.status(400).json({ error: Object.values(fields)[0] || 'Invalid request', fields });
}
