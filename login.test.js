const assert = require('node:assert/strict');
const test = require('node:test');
const passport = require('passport');
const login = require('./login');

const auth = login(passport, {
  issuer: 'https://hydra.example.org',
  scope: ['public_profile', 'vote'],
  authorizationURL: 'https://hydra.example.org/oauth2/auth',
  tokenURL: 'https://hydra.example.org/oauth2/token',
  clientID: 'voting',
  clientSecret: 'test',
  callbackURL: 'https://voting.example.org/auth'
}, () => {}, 'example.org', ['ru', 'eu']);

for (const [region, prefix] of [['ru', 'ru.'], ['global', ''], ['eu', 'eu.'], ['bad.host', ''], [undefined, '']]) {
  test('redirect via ' + region, async (t) => {
    const req = {
      get: () => region, hostname: 'voting.' + prefix + 'example.org',
      session: {}, query: {}, headers: {}
    };
    const location = await new Promise((resolve, reject) => {
      const res = {
        setHeader(key, value) { if (key === 'Location') resolve(value); },
        end() {}
      };
      auth(req, res, reject);
    });
    const url = new URL(location);
    assert.equal(url.searchParams.get('scope'), 'openid public_profile vote');
    assert.equal(url.origin, 'https://hydra.' + prefix + 'example.org');
    assert.equal(url.searchParams.get('redirect_uri'), 'https://voting.' + prefix + 'example.org/auth');

    // Stop before the network call, after Passport has checked the session state.
    const exchange = t.mock.method(require('oauth').OAuth2.prototype, 'getOAuthAccessToken', () => {});
    req.query = { code: 'test-code', state: url.searchParams.get('state') };
    auth(req, {}, assert.fail);
    assert.equal(exchange.mock.callCount(), 1);
    const call = exchange.mock.calls[0];
    assert.equal(call.arguments[1].redirect_uri, url.searchParams.get('redirect_uri'));
    assert.equal(call.this._getAccessTokenUrl(), 'https://hydra.example.org/oauth2/token');
  });
}
