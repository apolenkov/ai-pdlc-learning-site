const isModule = <Module>(value: unknown): value is Module =>
  typeof value === 'object' && value !== null;

/** A module by its address; the caller names its type, as with `import … from`. */
export const loadModule = async <Module>(url: string): Promise<Module> => {
  const loaded: unknown = await import(url);
  if (!isModule<Module>(loaded)) throw new TypeError(`${url} is not a module`);
  return loaded;
};
