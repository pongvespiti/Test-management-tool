// const ui = require('./parts')('th', page.words)  ->  every part of the pictures in one language. See ../../README.md.
const core = require('./core.cjs');
module.exports = (lang, words) => {
  const c = core(lang, words);
  const controls = require('./controls.cjs')(c);
  const status = require('./status.cjs')(c);
  const overlay = require('./overlay.cjs')(c, controls, status);
  const shell = require('./shell.cjs')(c, controls, status);
  return { ...c, ...controls, ...status, ...overlay, ...shell };
};
