const OidcStrategy = require('passport-openidconnect');

// Register once. Each request uses its own region on both /login and /auth.
// The issuer, token exchange and userinfo endpoint stay on the main Hydra.
module.exports = function login(passport, options, verify, domain, regions) {
  const handlers = new Map();

  function register(region, config) {
    const name = region === 'global' ? 'faforever' : 'faforever-' + region;
    passport.use(name, new OidcStrategy(config, verify));
    handlers.set(region, passport.authenticate(name));
  }

  register('global', options);
  if (domain) {
    for (const region of regions) {
      const suffix = region + '.' + domain;
      register(region, {
        ...options,
        authorizationURL: 'https://hydra.' + suffix + '/oauth2/auth',
        callbackURL: 'https://voting.' + suffix + '/auth'
      });
    }
  }

  return function (req, res, next) {
    const region = req.get('FAF-Region');
    const regional = handlers.has(region) && req.hostname === 'voting.' + region + '.' + domain;
    const authenticate = handlers.get(regional ? region : 'global');
    return authenticate(req, res, next);
  };
};
