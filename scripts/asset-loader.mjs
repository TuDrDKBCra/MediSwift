export async function load(url, context, nextLoad) {
  if (url.endsWith('.png') || url.endsWith('.svg') || url.endsWith('.jpg')) {
    return {
      format: 'module',
      shortCircuit: true,
      source: 'export default "data:image/png;base64,mock";',
    };
  }
  return nextLoad(url, context);
}
