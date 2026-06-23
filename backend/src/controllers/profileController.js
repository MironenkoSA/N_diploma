const pool   = require('../config/db');
const bcrypt = require('bcryptjs');

const updateProfile = async (req, res) => {
  try {
    const { name, phone } = req.body;
    if (!name || !name.trim()) return res.status(400).json({ error: 'Имя не может быть пустым' });

    await pool.query(
      'UPDATE users SET name=$1, phone=$2 WHERE id=$3',
      [name.trim(), phone || null, req.user.id]
    );
    res.json({ name: name.trim(), phone: phone || null });
  } catch (err) { res.status(500).json({ error: err.message }); }
};

const changePassword = async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body;
    if (!currentPassword || !newPassword)
      return res.status(400).json({ error: 'Все поля обязательны' });
    if (newPassword.length < 8)
      return res.status(400).json({ error: 'Пароль минимум 8 символов' });
    if (!/[A-Z]/.test(newPassword))
      return res.status(400).json({ error: 'Нужна заглавная буква' });
    if (!/[0-9]/.test(newPassword))
      return res.status(400).json({ error: 'Нужна цифра' });

    const row = await pool.query('SELECT password_hash FROM users WHERE id=$1', [req.user.id]);
    const ok  = await bcrypt.compare(currentPassword, row.rows[0].password_hash);
    if (!ok) return res.status(400).json({ error: 'Неверный текущий пароль' });

    const hash = await bcrypt.hash(newPassword, 12);
    await pool.query('UPDATE users SET password_hash=$1 WHERE id=$2', [hash, req.user.id]);
    res.json({ message: 'Пароль изменён' });
  } catch (err) { res.status(500).json({ error: err.message }); }
};

module.exports = { updateProfile, changePassword };
