# Testing

Tests run with Vitest: `npm run test`, or `npm run test:watch` while developing.

- The test file stays next to the code: `screen.ts` and `screen.test.ts`.
- The name starts with the ID of the rule it proves: `it('RF90: uses only whole numbers, rounding down')`.
- Tests run in Node, without a browser. Do not import Phaser in a test: put the logic in a file that does not depend on it, as in `screen.ts`.
- To test a rule of the core, give it the test adapters (`Memory...`) of `src/adapters/`.
- What only Phaser can show (images, movement, sound) is checked in the running game.
