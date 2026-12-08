let transporter = null;

function getMailConfig() {
  const user = String(process.env.GMAIL_USER || '').trim();
  const appPassword = String(process.env.GMAIL_APP_PASSWORD || '').replace(/\s/g, '');
  const notificationTo = String(process.env.GMAIL_NOTIFICATION_TO || user).trim();
  return { user, appPassword, notificationTo };
}

function escapeHtml(value) {
  return String(value || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

function getTransporter() {
  if (transporter) return transporter;
  const nodemailer = require('nodemailer');
  const { user, appPassword } = getMailConfig();
  transporter = nodemailer.createTransport({
    host: 'smtp.gmail.com',
    port: 465,
    secure: true,
    auth: { user, pass: appPassword }
  });
  return transporter;
}

async function notifyMessage({ senderName, senderRole, studentName, teacherName, body }) {
  const { user, appPassword, notificationTo } = getMailConfig();
  if (!user || !appPassword || !notificationTo) {
    console.warn('Gmail notification skipped: configure GMAIL_USER, GMAIL_APP_PASSWORD and GMAIL_NOTIFICATION_TO.');
    return { sent: false, reason: 'not_configured' };
  }

  const safeBody = escapeHtml(body);
  const safeSender = escapeHtml(senderName || 'Người dùng');
  const safeStudent = escapeHtml(studentName || 'Học sinh');
  const safeTeacher = escapeHtml(teacherName || 'Giáo viên');
  const role = senderRole === 'parent' ? 'Phụ huynh' : 'Giáo viên';

  try {
    await getTransporter().sendMail({
      from: `"SmartLearning" <${user}>`,
      to: notificationTo,
      subject: `[SmartLearning] Tin nhắn mới từ ${safeSender}`,
      text: `${role}: ${senderName}\nHọc sinh: ${studentName}\nGiáo viên: ${teacherName}\n\n${body}`,
      html: `
        <div style="font-family:Arial,sans-serif;color:#172033">
          <h2 style="margin-bottom:12px">Tin nhắn mới trong SmartLearning</h2>
          <p><strong>Người gửi:</strong> ${role} ${safeSender}</p>
          <p><strong>Học sinh:</strong> ${safeStudent}</p>
          <p><strong>Giáo viên:</strong> ${safeTeacher}</p>
          <hr style="border:none;border-top:1px solid #dbe3ef">
          <p style="white-space:pre-wrap">${safeBody}</p>
        </div>
      `
    });
    return { sent: true };
  } catch (error) {
    console.error('Could not send Gmail message notification:', error);
    return { sent: false, reason: 'send_failed' };
  }
}

async function sendEmail({ subject, text, html }) {
  const { user, appPassword, notificationTo } = getMailConfig();
  if (!user || !appPassword || !notificationTo) {
    return { sent: false, reason: 'not_configured' };
  }
  try {
    await getTransporter().sendMail({ from: `"SmartLearning" <${user}>`, to: notificationTo, subject, text, html });
    return { sent: true };
  } catch (error) {
    console.error(`Could not send Gmail "${subject}":`, error);
    return { sent: false, reason: 'send_failed' };
  }
}

async function sendTo(to, { subject, text, html }) {
  const { user, appPassword } = getMailConfig();
  if (!user || !appPassword || !to) {
    return { sent: false, reason: 'not_configured' };
  }
  try {
    await getTransporter().sendMail({ from: `"SmartLearning" <${user}>`, to, subject, text, html });
    return { sent: true };
  } catch (error) {
    console.error(`Could not send Gmail "${subject}" to ${to}:`, error);
    return { sent: false, reason: 'send_failed' };
  }
}

async function notifyNewAssignment({ parentEmail, parentName, studentName, className, title, dueAt }) {
  const dueText = dueAt ? `Hạn nộp: ${dueAt}` : '';
  return sendTo(parentEmail, {
    subject: `[SmartLearning] Bài tập mới: ${title}`,
    text: `Xin chào ${parentName || 'quý phụ huynh'},\n\nHọc sinh ${studentName} có bài tập mới "${title}" trong lớp ${className || ''}.\n${dueText}\n\nVui lòng đăng nhập SmartLearning để xem và hoàn thành bài tập.`,
    html: `<p>Xin chào <strong>${escapeHtml(parentName || 'quý phụ huynh')}</strong>,</p><p>Học sinh <strong>${escapeHtml(studentName)}</strong> có bài tập mới: <strong>${escapeHtml(title)}</strong>.</p><p>Lớp: ${escapeHtml(className || '')}${dueAt ? `<br>Hạn nộp: ${escapeHtml(dueAt)}` : ''}</p><p>Vui lòng đăng nhập SmartLearning để xem bài tập.</p>`
  });
}

async function notifyIncompleteAssignment({ parentEmail, parentName, studentName, title, dueAt }) {
  return sendTo(parentEmail, {
    subject: `[SmartLearning] Nhắc nhở: Chưa hoàn thành "${title}"`,
    text: `Xin chào ${parentName || 'quý phụ huynh'},\n\nHọc sinh ${studentName} chưa hoàn thành bài tập "${title}".${dueAt ? `\nHạn nộp: ${dueAt}` : ''}\n\nVui lòng nhắc em đăng nhập và nộp bài.`,
    html: `<p>Xin chào <strong>${escapeHtml(parentName || 'quý phụ huynh')}</strong>,</p><p>Học sinh <strong>${escapeHtml(studentName)}</strong> chưa hoàn thành bài tập <strong>${escapeHtml(title)}</strong>.</p>${dueAt ? `<p>Hạn nộp: ${escapeHtml(dueAt)}</p>` : ''}<p>Vui lòng nhắc em đăng nhập SmartLearning và hoàn thành bài.</p>`
  });
}

async function notifyLearningReport({ parentEmail, parentName, studentName, periodText, summary }) {
  return sendTo(parentEmail, {
    subject: `[SmartLearning] Báo cáo học tập - ${studentName}`,
    text: `Xin chào ${parentName || 'quý phụ huynh'},\n\nBáo cáo học tập ${periodText} của ${studentName}:\n${summary}\n\nVui lòng đăng nhập SmartLearning để xem chi tiết.`,
    html: `<p>Xin chào <strong>${escapeHtml(parentName || 'quý phụ huynh')}</strong>,</p><p>Báo cáo học tập ${escapeHtml(periodText)} của <strong>${escapeHtml(studentName)}</strong>:</p><pre style="white-space:pre-wrap;font-family:Arial,sans-serif">${escapeHtml(summary)}</pre><p>Vui lòng đăng nhập SmartLearning để xem chi tiết.</p>`
  });
}

async function notifyAccountCreated({ email, fullName, role, password, loginUrl }) {
  const roleText = role === 'teacher' ? 'Giáo viên' : 'Phụ huynh';
  return sendTo(email, {
    subject: '[SmartLearning] Thông tin tài khoản của bạn',
    text: `Xin chào ${fullName || roleText},\n\nTài khoản ${roleText} của bạn đã được tạo.\nEmail đăng nhập: ${email}${password ? `\nMật khẩu tạm thời: ${password}` : ''}\n\nĐăng nhập tại: ${loginUrl || 'Địa chỉ ứng dụng SmartLearning'}${password ? '\nVui lòng đổi mật khẩu sau lần đăng nhập đầu tiên.' : ''}`,
    html: `<p>Xin chào <strong>${escapeHtml(fullName || roleText)}</strong>,</p><p>Tài khoản ${roleText} của bạn đã được tạo.</p><p><strong>Email:</strong> ${escapeHtml(email)}${password ? `<br><strong>Mật khẩu tạm thời:</strong> ${escapeHtml(password)}` : ''}</p><p>Đăng nhập tại: ${escapeHtml(loginUrl || 'Địa chỉ ứng dụng SmartLearning')}</p>${password ? '<p>Vui lòng đổi mật khẩu sau lần đăng nhập đầu tiên.</p>' : ''}`
  });
}

async function notifyCriticalError({ title, message, context }) {
  const to = String(process.env.GMAIL_CRITICAL_TO || process.env.GMAIL_NOTIFICATION_TO || '').trim();
  const { user, appPassword } = getMailConfig();
  if (!user || !appPassword || !to) return { sent: false, reason: 'not_configured' };
  try {
    await getTransporter().sendMail({
      from: `"SmartLearning Alerts" <${user}>`,
      to,
      subject: `[CRITICAL] ${title}`,
      text: `${message}\n\nNgữ cảnh:\n${context || 'Không có'}`,
      html: `<h2>${escapeHtml(title)}</h2><p>${escapeHtml(message)}</p><pre>${escapeHtml(context || 'Không có')}</pre>`
    });
    return { sent: true };
  } catch (error) {
    console.error('Could not send critical Gmail alert:', error);
    return { sent: false, reason: 'send_failed' };
  }
}

module.exports = {
  getMailConfig, escapeHtml, notifyMessage, sendEmail, sendTo,
  notifyNewAssignment, notifyIncompleteAssignment, notifyLearningReport,
  notifyAccountCreated, notifyCriticalError
};
