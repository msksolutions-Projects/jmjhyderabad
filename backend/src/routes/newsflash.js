const NewsFlashIssue = require('../models/NewsFlashIssue');
const { contentRouter } = require('./content');

/**
 * /api/v1/newsflash — News Flash issues (PDFs) for the website's News Flash page.
 * Visitors read published issues; admins add, edit and delete them (the stored PDF and cover go too).
 */
module.exports = contentRouter({
  Model: NewsFlashIssue,
  label: 'Issue',
  fields: ['title', 'description', 'status', 'pages'],
});
