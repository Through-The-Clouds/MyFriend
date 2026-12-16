// Normalize chat and terminal input without changing command arguments.
module.exports = function normalize (line) {
  const [first, ...rest] = line.trim().split(/\s+/)
  return [first.toLowerCase(), ...rest].join(' ')
}
