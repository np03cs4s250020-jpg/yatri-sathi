/** Turns an Axios error into { message, fields } for forms. */
export function formError(err) {
  const data = err?.response?.data;
  if (data?.error) return { message: data.error, fields: data.fields || {} };
  if (err?.response?.status === 429)
    return { message: 'Too many attempts. Please wait and try again.', fields: {} };
  return {
    message: 'Something went wrong. Please check your connection and try again.',
    fields: {},
  };
}
