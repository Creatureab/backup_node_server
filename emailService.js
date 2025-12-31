const nodemailer = require('nodemailer');
const config = require('./config');

class EmailService {
  constructor() {
    this.transporter = null;
    this.alertHistory = new Map(); // Track recent alerts to avoid spam
  }

  async initialize() {
    // Check if SMTP config exists, otherwise fall back to service-based
    if (config.email.host) {
      // SMTP configuration
      this.transporter = nodemailer.createTransport({
        host: config.email.host,
        port: config.email.port,
        secure: config.email.secure, // true for 465, false for other ports
        auth: {
          user: config.email.auth?.user || config.email.user,
          pass: config.email.auth?.pass || config.email.password
        },
        tls: {
          rejectUnauthorized: false // Accept self-signed certificates
        }
      });
    } else {
      // Service-based configuration (fallback)
      this.transporter = nodemailer.createTransport({
        service: config.email.service,
        auth: {
          user: config.email.user,
          pass: config.email.password
        }
      });
    }

    // Verify connection
    try {
      await this.transporter.verify();
      console.log('Email service initialized successfully');
      if (config.email.host) {
        console.log(`SMTP Server: ${config.email.host}:${config.email.port}`);
      }
    } catch (error) {
      console.error('Email service initialization failed:', error.message);
      console.error('Emails will not be sent until this is fixed!');
    }
  }

  async sendAlert(website) {
    // Check if transporter is initialized
    if (!this.transporter) {
      console.error(`Cannot send alert for ${website.name}: Email service not initialized`);
      return;
    }

    // Check if recipient emails are configured
    if (!config.email.to || config.email.to.length === 0) {
      console.error(`Cannot send alert for ${website.name}: No recipient emails configured`);
      return;
    }

    const alertKey = website.url;
    const now = Date.now();
    const lastAlert = this.alertHistory.get(alertKey);

    // Check cooldown period
    if (lastAlert && (now - lastAlert) < config.monitoring.alertCooldown) {
      console.log(`Alert for ${website.name} skipped (cooldown period)`);
      return;
    }

    const mailOptions = {
      from: config.email.from,
      to: config.email.to.join(', '),
      subject: `ALERT: ${website.name} is DOWN!`,
      html: `
        <h2>Website Monitoring Alert</h2>
        <p><strong>Website Name:</strong> ${website.name}</p>
        <p><strong>URL:</strong> ${website.url}</p>
        <p><strong>Status:</strong> DOWN</p>
        <p><strong>Time:</strong> ${new Date().toLocaleString()}</p>
        <p><strong>Error:</strong> ${website.lastError || 'Connection failed'}</p>
        <hr>
        <p>Please investigate this issue immediately.</p>
      `,
      text: `
        ALERT: ${website.name} is DOWN!
        
        Website: ${website.url}
        Time: ${new Date().toLocaleString()}
        Error: ${website.lastError || 'Connection failed'}
        
        Please investigate this issue immediately.
      `
    };

    try {
      await this.transporter.sendMail(mailOptions);
      this.alertHistory.set(alertKey, now);
      console.log(`Alert email sent for ${website.name} to ${config.email.to.join(', ')}`);
    } catch (error) {
      console.error(`Failed to send alert email for ${website.name}:`, error.message);
      console.error('Full error details:', {
        code: error.code,
        command: error.command,
        response: error.response,
        responseCode: error.responseCode
      });
    }
  }

  async sendRecoveryAlert(website) {
    // Check if transporter is initialized
    if (!this.transporter) {
      console.error(`Cannot send recovery alert for ${website.name}: Email service not initialized`);
      return;
    }

    // Check if recipient emails are configured
    if (!config.email.to || config.email.to.length === 0) {
      console.error(`Cannot send recovery alert for ${website.name}: No recipient emails configured`);
      return;
    }

    const mailOptions = {
      from: config.email.from,
      to: config.email.to.join(', '),
      subject: `RECOVERY: ${website.name} is back ONLINE`,
      html: `
        <h2>Website Recovery Notification</h2>
        <p><strong>Website Name:</strong> ${website.name}</p>
        <p><strong>URL:</strong> ${website.url}</p>
        <p><strong>Status:</strong> ONLINE</p>
        <p><strong>Recovery Time:</strong> ${new Date().toLocaleString()}</p>
        <hr>
        <p>The website is now responding normally.</p>
      `,
      text: `
        RECOVERY: ${website.name} is back ONLINE
        
        Website: ${website.url}
        Recovery Time: ${new Date().toLocaleString()}
        
        The website is now responding normally.
      `
    };

    try {
      await this.transporter.sendMail(mailOptions);
      console.log(`Recovery email sent for ${website.name} to ${config.email.to.join(', ')}`);
    } catch (error) {
      console.error(`Failed to send recovery email for ${website.name}:`, error.message);
    }
  }
}

module.exports = new EmailService();