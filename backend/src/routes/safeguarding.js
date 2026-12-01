const SafeguardingDoc = require('../models/SafeguardingDoc');
const { contentRouter } = require('./content');

/**
 * /api/v1/safeguarding — PDFs for the website's Safeguarding page.
 * Visitors read published documents; admins add, edit and delete them (the stored PDF and cover go too).
 */
module.exports = contentRouter({
  Model: SafeguardingDoc,
  label: 'Document',
  fields: ['title', 'description', 'status', 'pages'],
});
