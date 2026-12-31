/** The libraries of the study: MIT, tested with vitest, and with a history that names its fixes. */
export const WINDOW = { from: '2026-10-01', to: '2026-12-30' }

export interface Library {
  repo: string
  /** Up to where its history is read, so that anybody finds the same fixes. */
  head: string
  source: RegExp
  tests: RegExp
  /** How it installs what it needs, when its lock file does not say it. */
  install?: string
  /** Its tests start from the main folder, even if a package has settings of its own. */
  fromRoot?: boolean
  /** What has to be built before its tests can start. */
  build?: string
}

const any = /./
const packages = (more = 'src') => new RegExp(`^packages/[^/]+/(${more})/`)
export const LIBRARIES: Library[] = [
  { repo: 'honojs/hono', head: '62afa2ad9d617db720ba97a1bec20aa75116f615', source: /^src\//, tests: /^src\// },
  { repo: 'open-circle/valibot', head: '80bf019bae6d60ddf3325678ea5278cfc3fe002c', source: /^(library|packages\/[^/]+)\/src\//, tests: any },
  { repo: 'h3js/h3', head: '238aa8ae9ec53ed0a70d37df9f0e525daaf62b1e', source: /^src\//, tests: any },
  { repo: 'colinhacks/zod', head: '43ef1883df72bf73116cd49c5f9e5be057a6ced1', source: /^packages\/zod\/src\//, tests: any,
    // Its lock file looks like the one of pnpm, but only this program reads it.
    install: 'npx -y @nubjs/nub@0.11.6 install --frozen-lockfile --ignore-scripts', fromRoot: true },
  { repo: 'vuejs/core', head: '1d11d9d02fc16658559e7ca2a625008ea1fca241', source: packages(), tests: any },
  { repo: 'vuejs/router', head: '9916eaebe63d9e91342352c6d77fd796bfcebbfb', source: packages(), tests: any },
  { repo: 'TanStack/query', head: '72256f83c862f55edf2bcd355e0f7417b1121bd8', source: packages(), tests: any },
  { repo: 'TanStack/virtual', head: 'e74ca3ce527b1423bf5ff73b9b4129a2e804e475', source: packages(), tests: any,
    // The versions for each framework import the core as it is published.
    build: 'corepack pnpm --filter @tanstack/virtual-core run build' },
  { repo: 'reduxjs/redux-toolkit', head: '69820b1eeba213891b8b32c113358c8b748801c6', source: packages(), tests: any },
  { repo: 'immerjs/immer', head: '06364d1444eb72619418154391762dc589c65890', source: /^src\//, tests: any },
  { repo: 'axios/axios', head: 'e9c14fc86c19d0ae803f6b4f0cb318e6c94b1787', source: /^lib\//, tests: /^tests\/unit\// },
  { repo: 'cheeriojs/cheerio', head: '2d172af5b0976b4f6bb1da88245bcde04f620bf6', source: /src\//, tests: any },
  { repo: 'unocss/unocss', head: '6d9cff1029dc24a87a9dff025f8a15f2cd8b9f32', source: /^packages/, tests: any },
  { repo: 'statelyai/xstate', head: '39b8207615b505b9d3d8e9d530a7f5decfa7af76', source: packages(), tests: any },
  { repo: 'vitejs/vite', head: '744c1c3c6a98234674b51a081467c4c17e16337f', source: /^packages\/vite\/src\//, tests: /__tests__/,
    // vitest runs on top of the vite that is in this repository. The tests read the source, not this copy.
    build: 'corepack pnpm --filter vite run build-bundle' },
  { repo: 'recharts/recharts', head: '91ce7f48fd71523df5fb6ce11ebe74260b774aa1', source: /^src\//, tests: any },
  { repo: 'Effect-TS/effect', head: '979c8d24160dbdd64ec33bcb7a384866bbb92bbb', source: packages(), tests: any },
  { repo: 'solidjs/solid', head: '8802fc5d8d9b3d2c98615a536fc663b394714e76', source: packages(), tests: any },
]
