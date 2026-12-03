/**
 * Removes private fields whenever a document is turned into JSON,
 * so they can never leak through an API response by accident.
 * Fields listed here should also use `select: false` in the schema.
 */
export function hidePrivateFields(schema, { paths = [] } = {}) {
  const transform = (doc, ret) => {
    for (const path of paths) {
      const parts = path.split('.');
      let target = ret;
      for (let i = 0; i < parts.length - 1 && target; i += 1) target = target[parts[i]];
      if (target) delete target[parts.at(-1)];
    }
    delete ret.__v;
    return ret;
  };
  schema.set('toJSON', { virtuals: true, transform });
  schema.set('toObject', { virtuals: true, transform });
}
