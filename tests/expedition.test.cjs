const assert = require('node:assert/strict');
const { Model, freshProfile, enemyWindup } = require('./compiled/GameModel');
const { SaveStore } = require('./compiled/SaveStore');

const idle = { x: 0, y: 0 };
const slots = new Map();
const store = new SaveStore({
  getItem: key => slots.get(key) ?? null,
  setItem: (key, value) => slots.set(key, value),
});
const profile = freshProfile();
let model = new Model(profile);
model.startExpedition();
model.spawned = model.quota + 1;

function tick(seconds) {
  for (let i = 0; i < Math.round(seconds * 20); i++) {
    model.step(.05, idle, false);
  }
}

function reachMarker() {
  const { x, y } = model.route.marker;
  model.player.x = x;
  model.player.y = y;
}

tick(.4);
assert.equal(model.route.phase, 'seek');
reachMarker();
tick(2.3);
assert.equal(model.route.phase, 'choose');
assert.equal(model.route.choices.length, 3);
const elapsed = model.elapsed;
tick(2);
assert.equal(model.elapsed, elapsed);
assert.equal(model.selectRelic('spring'), false);

profile.run = model.snapshot();
assert.ok(store.save(profile));
const restored = store.load();
model = new Model(restored, restored.run);
assert.equal(model.route.phase, 'choose');
assert.ok(model.selectRelic('edge'));
assert.equal(model.selectRelic('edge'), false);
assert.equal(model.damage, 6.25);
reachMarker();
tick(.1);
let guard = model.enemies.find(enemy => enemy.routeGuard);
assert.ok(guard);
assert.equal(enemyWindup(guard), 1.1);
guard.hp = 24;
assert.equal(enemyWindup(guard), .72);
assert.ok(store.save(Object.assign(restored, { run: model.snapshot() })));
const checkpoint = store.load();
model = new Model(checkpoint, checkpoint.run);
guard = model.enemies.find(enemy => enemy.routeGuard);
assert.equal(guard.hp, 24);
assert.equal(model.enemies.filter(enemy => enemy.routeGuard).length, 1);
guard.x = model.player.x + 20;
guard.y = model.player.y;
guard.hp = 1;
assert.ok(model.attack('rain'));
assert.equal(model.route.phase, 'choose');
assert.equal(checkpoint.coins, 12);
assert.ok(model.selectRelic('ward'));
model.player.invuln = 100;
reachMarker();
tick(3);
assert.equal(model.route.phase, 'hold');
const charge = model.route.fraction;
model.player.x -= 500;
tick(1);
assert.ok(model.route.fraction < charge);
reachMarker();
tick(7);
assert.equal(model.status, 'won');
assert.equal(model.route.cleared, 3);
assert.equal(checkpoint.expedition.clears, 1);
assert.equal(checkpoint.expedition.attempts, 1);
assert.equal(checkpoint.coins, 48);
assert.equal(checkpoint.run, undefined);
tick(3);
assert.equal(checkpoint.coins, 48);
assert.ok(store.save(checkpoint));
assert.equal(store.load().expedition.clears, 1);

const failed = new Model(freshProfile());
failed.startExpedition();
failed.player.hp = 1;
failed.enemies.push({
  id: 1, kind: 0, hp: 8, max: 8, x: 20, y: 0, state: 'windup', timer: .01,
  aim: { x: 0, y: 0 }, flash: 0,
});
failed.step(.05, idle, false);
assert.equal(failed.status, 'lost');
assert.deepEqual(failed.profile.expedition, { attempts: 1, clears: 0, bestTime: 0, farthest: 0 });
console.log('PASS route navigation, relic selection, save recovery, guard phases, sealing, success and defeat');
