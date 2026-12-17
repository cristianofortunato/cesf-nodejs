const bcrypt = require('bcryptjs');

async function compareStoredPassword(password, storedPassword) {
  const provided = String(password || '');
  const stored = String(storedPassword || '');

  let valid = false;

  try {
    valid = await bcrypt.compare(provided, stored);
  } catch (error) {
    valid = false;
  }

  if (!valid) valid = provided === stored;
  return valid;
}

module.exports = {
  compareStoredPassword
};