const { PostHog } = require('posthog-node');

const ANALYTICS_ENABLED = false;
const client = ANALYTICS_ENABLED ? new PostHog('phc_fixture') : null;

module.exports = { client };
