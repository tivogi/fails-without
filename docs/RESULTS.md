# Every bug, one by one

This page is written by `study/table.ts`. What each word means is in [the method](METHOD.md). The whole answers, with their tests, are in `study/data/journal.jsonl`, and what the tests printed is in `study/data/proofs.jsonl`. What says *read afterwards* was written by an AI that looked at the code.

To repeat one: `node study/ask.ts exam` asks again the ones that are missing from the journal, and the *prove* step of `.github/workflows/study.yml` runs their tests.

## The exam

| Bug, by its fix | As it arrived | Fix undone | Bug corrected |
|---|---|---|---|
| axios/axios: [fix(utils): ignore a non-function replacer in toJSONObject](https://github.com/axios/axios/commit/2b8e022e4d8f3148ce9faa9641f270f4a1e83886) | [Found nothing](https://github.com/axios/axios/commit/d0b4227ce75fd93ff069aecda4b45361db4371cb) | Proved | Found nothing |
| vuejs/router: [fix(scroll): keep scroll positions in memory when sessionStorage fails](https://github.com/vuejs/router/commit/3ffae5c203f82d23bb0da88ab9acf62bef61fdb5) | [Found nothing](https://github.com/vuejs/router/commit/baa5f6f880af525dafca008cdc399e709b8791d2) | Proved | Fails in both (2nd try) |
| honojs/hono: [fix(jsx): preserve self-closing void elements in cloneElement](https://github.com/honojs/hono/commit/43379d93e23abaaa54ff85f2ce64a149f50d4295) | [Proved](https://github.com/honojs/hono/commit/09a81e4f01375f3b37c671d7e213893879474778) | Proved | Fails in both (2nd try) |
| recharts/recharts: [fix(Tooltip): order null sort keys before undefined and add regression tests](https://github.com/recharts/recharts/commit/48e112513bb7c9103641e218ac3e900bcdf75a66) | [Does not load (2nd try)](https://github.com/recharts/recharts/commit/c95af3de7720fd8d00369ea31d7b6553a0c9d61d) | Proved | Does not load (2nd try) |
| TanStack/virtual: [fix(virtual-core): keep only the last rows of a list above the viewport in a shared scroll element](https://github.com/TanStack/virtual/commit/54a3f7d3cc32b373187b3802d81cb4b24ae08b0b) | [Found nothing](https://github.com/TanStack/virtual/commit/9d7ff6781767f1b9ea30ef69f42d72d8524ab75d) | Proved | Found nothing |
| vuejs/router: [fix(unplugin): keep parent nodes with components when removing children](https://github.com/vuejs/router/commit/57b2ad6168c3129f23fabd882defe572cf5ea097) | [Proved](https://github.com/vuejs/router/commit/10a8b773eecaa7facfb9291fc01a86d2506479b0) | Proved | Fails in both (2nd try) |
| open-circle/valibot: [fix(base64): reject non-ASCII characters accepted by Unicode case folding](https://github.com/open-circle/valibot/commit/68b75a9b6cec68918ead8c34ae6e95c37d4332d5) | [Proved](https://github.com/open-circle/valibot/commit/d19a019d7da111bac069013ae3fb20c441891a7d) | Proved | Fails in both (2nd try) |
| colinhacks/zod: [fix(v4): reject prototype keys in z.hash and restore the built hostname check](https://github.com/colinhacks/zod/commit/81e631457e191330e2d8e7d1960202a7244a4de6) | [Found nothing](https://github.com/colinhacks/zod/commit/6be58242b67316ff4ea8848f11f41559e13d2bd1) | Proved (2nd try) | Found nothing |
| open-circle/valibot: [fix(cache): escape string cache key components](https://github.com/open-circle/valibot/commit/81f2fce223ecd51e0898ab6cf7d18d118d1111a6) | [Fails in both (2nd try)](https://github.com/open-circle/valibot/commit/4bef9a78ded2a628b16b65273137ff55a3d4ade3) | Does not fail (2nd try) | Fails in both (2nd try) |
| reduxjs/redux-toolkit: [fix(query): release abort listeners after retry backoff](https://github.com/reduxjs/redux-toolkit/commit/87f9aa7d4aaa3b2ef76822a0f42234ca6b2f2427) | [Fails in both (2nd try)](https://github.com/reduxjs/redux-toolkit/commit/c86d948bd8d6a000b5cf192278213abab85682ce) | Proved | Found nothing |
| open-circle/valibot: [fix(library): accept uppercase prefixes for hexadecimal and octal regexes](https://github.com/open-circle/valibot/commit/8d2b5c2659fdde84d93ec3ecdad8c70e4c186886) | [Proved](https://github.com/open-circle/valibot/commit/f42b8c429143ddb40fc77011169c39f5884d6150) | Proved |  |
| axios/axios: [fix(interceptors): restore numeric-string interceptor IDs](https://github.com/axios/axios/commit/a07c81a53c18684f72c5a47a5fc970c11797314f) | [Found nothing](https://github.com/axios/axios/commit/712e02373f1c5ac72fdf5da16f04838338ba817e) | Proved |  |
| solidjs/solid: [fix(signals): an action opens content that reads isPending at once](https://github.com/solidjs/solid/commit/aa9ad1e4bd6bcc302ce958b8357f72031e3c5e1d) | [Fails in both (2nd try)](https://github.com/solidjs/solid/commit/08490a96c233d4b77ef3716cc81ebf56c4b0e880) | Does not fail (2nd try) |  |
| TanStack/virtual: [fix(virtual-core): keep the resize batch fast path with a custom shouldAdjust](https://github.com/TanStack/virtual/commit/b5dc193fbbabf121bb189ee21256d20273088533) | [Found nothing (2nd try)](https://github.com/TanStack/virtual/commit/c8ec72d15cb0bf91dd61d27f4470896beeebf481) | Proved (2nd try) |  |
| axios/axios: [fix(core): preserve short reconstructed request stacks](https://github.com/axios/axios/commit/c4303eeb601d3d5914a0f425cc7539616fdc7ea7) | [Fails in both (2nd try)](https://github.com/axios/axios/commit/363185461b90b1b78845dc8a99a1f103d9b122a1) | Proved |  |
| recharts/recharts: [fix(Dot): render nothing for a string radius that is not finite](https://github.com/recharts/recharts/commit/c5a67bbb5fb52ddcf06f2f2b394fa906d4e7e3f8) | [Found nothing](https://github.com/recharts/recharts/commit/cfbe404c3f8eeb48bc272444088de5bc626fc5b4) | Proved |  |
| vuejs/router: [fix(experimental): keep index links active across groups](https://github.com/vuejs/router/commit/cb1a38e9936b3b23d4899660264b9cd510118b1e) | [Found nothing (2nd try)](https://github.com/vuejs/router/commit/9d0db31cae758d92ca33a1098d9ad62e36781bec) | Proved |  |
| h3js/h3: [fix(response): skip prepared headers merge for 101 upgrade responses](https://github.com/h3js/h3/commit/ccd127b48e21a8be1439406932372aaa20a0b0fd) | [Found nothing](https://github.com/h3js/h3/commit/9f766d92119ed76dfb02ccddfd90ec65dffe9a06) | Proved |  |
| colinhacks/zod: [fix(v4): check every earlier part before rewriting a template literal's catch-all](https://github.com/colinhacks/zod/commit/d8df72cf5f736f24f7a0672d3f462b79ec274909) | [Found nothing](https://github.com/colinhacks/zod/commit/3a2080512f4bb43b22879968856d987aaccf6125) | Proved |  |
| vuejs/router: [fix(experimental): compare query values element by element in R0123](https://github.com/vuejs/router/commit/e61913816b3e6b96996c1239391804b10c9a59b6) | [Fails in both (2nd try)](https://github.com/vuejs/router/commit/57a205713470c4396f2b3d68d2313c3be9c11a5b) | Fails in both (2nd try) |  |
| honojs/hono: [fix(jsx/dom): restore the useActionState changes removed by #5636](https://github.com/honojs/hono/commit/e86bdaf4c98035b6a0fa8b76e84061e518813ce1) | [Fails in both (2nd try)](https://github.com/honojs/hono/commit/354836132e32d87637b30e8c3a60fd2d997ba2a8) | Proved |  |
| vuejs/router: [fix: keep non-object props when merging](https://github.com/vuejs/router/commit/efa7188510776dc31758835e9d21e99c93e4a629) | [Proved](https://github.com/vuejs/router/commit/f6836faff23f9e61a06e2e9abbcf402f94cdf43c) | Proved |  |
| recharts/recharts: [fix(a11y): leave arrow keys with Alt, Ctrl or Meta to the browser](https://github.com/recharts/recharts/commit/f7c150f9e1791f3b80bf9501f70b57afcb0ed213) | [Fails in both (2nd try)](https://github.com/recharts/recharts/commit/e32f775baa43686d7b0e09f8b06e93ea1f5425e3) | Proved |  |
| unocss/unocss: [fix(preset-wind4): drop the from keyword in linear gradient angles](https://github.com/unocss/unocss/commit/fd42165a8c9f7264027d382c0c78eebf118a8103) | [Proved](https://github.com/unocss/unocss/commit/c698cbeaff45e2ca3532f9403524680ad1f442a0) | Proved |  |
| TanStack/virtual: [fix(virtual-core): rebuild cleared measurements before resizeItem after measure()](https://github.com/TanStack/virtual/commit/ff967974a7b906cb9e483ffafde89f585f8149a6) | [Found nothing](https://github.com/TanStack/virtual/commit/38ca5d9cf968f4d9581509bd553c4aee2fdafc78) | Does not fail (2nd try) |  |

## Out of the exam

These were asked first and do not count. Nothing proves that the change in the second column brought the bug: in at least six of them it was there before. [What happened](METHOD.md#the-review-and-a-second-list-of-bugs).

| Bug, by its fix | As it arrived | Fix undone | Bug corrected |
|---|---|---|---|
| TanStack/virtual: [fix(virtual-core): refresh layout before adjusting for item resize](https://github.com/TanStack/virtual/commit/38ca5d9cf968f4d9581509bd553c4aee2fdafc78) | [Found nothing](https://github.com/TanStack/virtual/commit/92c697f7b9c5189137b14f0b0fb41a29eddedbc6) | Proved | Found nothing |
| axios/axios: [fix(core): measure response duration with performance.now()](https://github.com/axios/axios/commit/4417c7e2e485375905f028ed642b8cad86a39d38) | [Fails in both (2nd try)](https://github.com/axios/axios/commit/e5195ecf405cf791b7ad2715156d6bc98b5f3928) | Proved | Fails in both (2nd try) |
| vuejs/router: [fix(experimental): display location on its own line in VUE\_ROUTER\_R0129](https://github.com/vuejs/router/commit/457fabe2f2546d4b58c542a5d0628323aff0cc7f) | [Found nothing](https://github.com/vuejs/router/commit/753a0d9cf144eab2ef7acb5fdde2c3a73bf58036) | Proved | Found nothing |
| vuejs/router: [fix(volar): use ts.idText for identifiers in vue-tsc](https://github.com/vuejs/router/commit/4c1f1fbd5bc9dd82cbdbf473e770450f1a7de234) | [Found nothing](https://github.com/vuejs/router/commit/432107d3508164a22814cedb955976f4f18adc56) | Fails in both (2nd try) | Found nothing |
| colinhacks/zod: [fix(locales): remove literal "undefined" from lt and hy messages](https://github.com/colinhacks/zod/commit/4fb18a3eef81c50d77194607bcbc1e76a9a48487) | [Proved](https://github.com/colinhacks/zod/commit/3dc310b60c12cd45003d4379a4c6807ddb55f57f) | Proved | Found nothing |
| axios/axios: [fix(core): reject nullish url in getUri like dispatched requests](https://github.com/axios/axios/commit/530adb0aa507a927a8c7efc1e129c9561e546bf5) | [Found nothing](https://github.com/axios/axios/commit/bd3401f1c5f9a9922c68f1d42f7ebdc03a4b9533) | Proved | Found nothing |
| TanStack/query: [fix(vue-query-devtools): update client when prop changes](https://github.com/TanStack/query/commit/67705fd6ad164dc8ca99d44374206f62dd6a03f2) | [Fails in both (2nd try)](https://github.com/TanStack/query/commit/ec4214a5dfd8d214b2b9e0212b994809bee28b71) | Proved |  |
| TanStack/virtual: [fix(vue-virtual): detach observers when the scroll element becomes null](https://github.com/TanStack/virtual/commit/6936d2f7503afc6f8aeb2788e6dcc0d20ec0ccdf) | [Proved](https://github.com/TanStack/virtual/commit/078fd5805956c0a0c39af2bda56ca18c0e5f5436) | Proved |  |
| vuejs/core: [fix(compiler-ssr): keep directive content fallback with v-model on custom elements](https://github.com/vuejs/core/commit/7824fe4af3b44f5942968ef771fb19ffd80547ac) | [Found nothing (2nd try)](https://github.com/vuejs/core/commit/64accc752febe08295efabf061fa1a92a8279109) | Proved (2nd try) |  |
| axios/axios: [fix(fetch): cancel ReadableStream body after response stream capability probe](https://github.com/axios/axios/commit/85ffbafab1a3f4385b6a4118692a6995ce71d9d8) | [Found nothing](https://github.com/axios/axios/commit/38ba1b3d2b0aa5ada0463a37a548feb83a84dfa1) | Proved |  |
| recharts/recharts: [fix(Legend): mark the entries of a hidden Pie, Funnel and RadialBar as inactive](https://github.com/recharts/recharts/commit/8c8ebc789b3e77b06328bab4d80f1b843ba68f84) | [Found nothing](https://github.com/recharts/recharts/commit/2eaa09a993fe4ffdaeafdceb05d31fddaed3db85) | Proved |  |
| open-circle/valibot: [fix(creditCard): accept Discover cards with 644-649 prefixes](https://github.com/open-circle/valibot/commit/8d7bd756046babf29ca825d66f855bc522b5cadc) | [Fails in both (2nd try)](https://github.com/open-circle/valibot/commit/f86b8611d92bd68042f24d9413b7c353d5c1a3c1) | Proved |  |
| cheeriojs/cheerio: [fix(manipulation): resolve wrapper selectors once per call](https://github.com/cheeriojs/cheerio/commit/b101cb7961914178c35bb45eb804ed462e6d803e) | [Found nothing](https://github.com/cheeriojs/cheerio/commit/8eaa0ebc1e690ae2dc37de4a74bf6c12aeabe947) | Proved |  |
| colinhacks/zod: [fix(v4): emit valid JSON Schema for empty tuples](https://github.com/colinhacks/zod/commit/b539e16671e0aa7aa1739a2b1102cc26ed5267ee) | [Found nothing](https://github.com/colinhacks/zod/commit/97edd70a8f0d34ec6f50e8255713d3d49a106e2c) | Proved |  |
| recharts/recharts: [fix(ReferenceArea): skip rendering when coordinates are not finite](https://github.com/recharts/recharts/commit/b65a04e6fd609241f4d66c31f2df66ec3914f6ee) | [Found nothing](https://github.com/recharts/recharts/commit/1aa6dee43e974d61be1c717bd2342afbce013364) | Proved (2nd try) |  |
| honojs/hono: [fix(client): detect the JSON media type with whitespace before a parameter](https://github.com/honojs/hono/commit/c0fd46eb6f9f3330f0763913b0b74548a966718d) | [Fails in both (2nd try)](https://github.com/honojs/hono/commit/cd9629d45cbd43733f7fb71d5b592d35855d86ac) | Proved |  |
| colinhacks/zod: [fix(v4): fail an intersection whose operand stopped at a rejected key](https://github.com/colinhacks/zod/commit/c2f7775808bd38e051850ec347005529f786f5d5) | [Fails in both (2nd try)](https://github.com/colinhacks/zod/commit/43f0ef43ff7ce8042f02ed92f21a6420ebe47aaa) | Proved |  |

## What the model said in the exam

### axios/axios: fix(utils): ignore a non-function replacer in toJSONObject

`axios-2b8e022`

- **reversed, proved.** Non-function replacer arguments are no longer ignored. For example, \`\[{a: 1}, {b: 2}\].map(utils.toJSONObject)\` now throws \`TypeError: replacer is not a function\` on the second element because \`Array.prototype.map\` supplies index \`1\` as the replacer, instead of returning \`\[{a: 1}, {b: 2}\]\`.

### vuejs/router: fix(scroll): keep scroll positions in memory when sessionStorage fails

`router-3ffae5c`

- **reversed, proved.** When sessionStorage is blocked or full, saving a scroll position now loses the only copy, so a subsequent back/forward navigation calls scrollBehavior with null instead of the saved position. The previous in-memory map preserved same-document scroll restoration even when persistence threw. For example, scrolling /b to top=1000, going back, and then going forward with unavailable sessionStorage should restore { left: 0, top: 1000 }, but now does not.
- **clean, fails in both (2nd try).** On an initial navigation that redirects, the saved scroll position is looked up using the redirect destination's fullPath instead of the path of the history entry being loaded. After reloading an entry whose saved position was stored under the original path, a redirect therefore passes null to scrollBehavior and loses the restored scroll position; the previous history.state fallback preserved it. *Read afterwards: the position is looked up by the address where the redirect ends, as it says, and that is still so in the last version.*

### honojs/hono: fix(jsx): preserve self-closing void elements in cloneElement

`hono-43379d9`

- **natural, proved.** Cloning an empty void element without supplying replacement children now creates an \`\[undefined\]\` child list instead of an empty one. For example, \`cloneElement(\<hr /\>, {}).toString()\` returns \`'\<hr\>\</hr\>'\` rather than the expected \`'\<hr/\>'\`, because the void-element self-closing check requires zero children.
- **reversed, proved.** Cloning an element with no children now supplies one \`undefined\` child instead of no children. Consequently, cloning a childless void element such as \`\<hr /\>\` renders \`\<hr\>\</hr\>\` rather than the expected self-closing \`\<hr/\>\`.
- **clean, fails in both (2nd try).** When no child arguments are supplied, cloneElement reuses the original children even when the new props explicitly provide \`children\`. For example, \`cloneElement(\<div\>Hello\</div\>, { children: 'World' })\` renders \`\<div\>Hello\</div\>\` instead of \`\<div\>World\</div\>\`. *Read afterwards: it does happen, and it still does in the last version. Whether it is a bug is for the project to say.*

### recharts/recharts: fix(Tooltip): order null sort keys before undefined and add regression tests

`recharts-48e1125`

- **natural, does not load (2nd try).** When a custom itemSorter returns NaN for one entry, both relational comparisons with that key are false, so the comparator treats the entry as equal to every other entry. This can leave the other tooltip items unsorted, whereas the previous sortBy implementation places NaN keys after ordinary numeric keys. *Read afterwards: the first try had the same idea and its test ran, but failed in both versions. This one has a space inside the name of a package.*
- **reversed, proved.** Removing the null-specific comparator branches means null sort keys are compared as zero (or treated as equal to strings) instead of being placed after all defined keys. For payload sort keys in the order 2, null, 1, the rendered tooltip order becomes null, 1, 2 rather than 1, 2, null.
- **clean, does not load (2nd try).** When \`itemSorter\` sorts numeric values and any sort key is \`NaN\`, the new comparator returns 0 for every comparison involving that key, leaving the \`NaN\` entry in its original position instead of sorting it last as the previous lodash-like \`sortBy\` did. For payload sort keys \`\[NaN, 2, 1\]\`, the tooltip renders \`not-a-number\`, \`small\`, \`large\` instead of \`small\`, \`large\`, \`not-a-number\`. *Read afterwards: the first try had the same idea and its test ran, but failed in both versions. This one has a space inside the name of a package.*

### TanStack/virtual: fix(virtual-core): keep only the last rows of a list above the viewport in a shared scroll element

`virtual-54a3f7d`

- **reversed, proved.** When other content follows the virtualized list inside the same scroll element, scrolling into that trailing content is clamped to the list's own maximum offset. For a 5,000px list in a 500px viewport followed by 500px of content, an offset of 4,800px should render items 96–99, but the change renders items 90–99 as though the offset were 4,500px.

### vuejs/router: fix(unplugin): keep parent nodes with components when removing children

`router-57b2ad6`

- **natural, proved.** Removing the last child route also removes a surviving \`\_parent.vue\` node: \`\_parent\` sets \`name\` to \`false\`, so \`isMatchable()\` returns false even though the node still has a component. For example, after inserting \`nested/\_parent.vue\` and \`nested/child.vue\`, calling \`removeChild('nested/child.vue')\` incorrectly removes \`nested\` from the root tree.
- **reversed, proved.** Removing the last child page of a \`\_parent.vue\` layout now deletes the layout node because its conventional \`name: false\` makes it non-matchable, even though it still has a component. If another child page is added later, the recreated parent has lost that layout, so the new route no longer renders it.
- **clean, fails in both (2nd try).** Repeated deletion is not a no-op for a detached node whose path segment is empty, such as the node for \`index.vue\`. After \`removeChild('index.vue')\` detaches it, \`isRoot()\` misclassifies it as the root because it has no parent or components and its \`fullPath\` is \`/\`, so another \`delete()\` throws \`Cannot delete the root node.\` *Read afterwards: it does happen, and it still does in the last version. Whether it is a bug is for the project to say.*

### open-circle/valibot: fix(base64): reject non-ASCII characters accepted by Unicode case folding

`valibot-68b75a9`

- **natural, proved.** Adding the Unicode-aware \`i\` flag makes the Base64 character class accept non-ASCII characters whose Unicode case folds to ASCII letters. For example, \`Zm9ſ\` (long s, U+017F) and \`Zm9K\` (Kelvin sign, U+212A) are now accepted as Base64 even though they contain characters outside the Base64 alphabet.
- **reversed, proved.** Adding the \`i\` flag together with \`u\` makes \`\[a-z\]\` also match non-ASCII characters via Unicode case folding, notably long s (U+017F) and the Kelvin sign (U+212A). Consequently, the Base64 action wrongly accepts strings such as \`Zm9ſ\` and \`Zm9K\`, even though Base64 uses an ASCII-only alphabet.
- **clean, fails in both (2nd try).** The new \`iu\` flags make the scope-ID class \`\[a-z\]\` match Unicode case-folding characters, so the invalid IPv6 address \`fe80::1%ethK\` (containing the Kelvin sign) is now accepted. The previous ASCII-only character classes rejected it; the fix should preserve ASCII case-insensitive matching without admitting non-ASCII characters. *Its test passes in the last version of the library: the project ended up changing that too.* *Read afterwards: it is a second bug of the same change, in another line. The project corrected it in [f0614f2](https://github.com/open-circle/valibot/commit/f0614f2), with the same explanation.*

### colinhacks/zod: fix(v4): reject prototype keys in z.hash and restore the built hostname check

`zod-81e6314`

- **reversed, proved (2nd try).** Removing the own-property check makes the invalid runtime format \`\_\_proto\_\_\` resolve to \`Object.prototype\` instead of being rejected. JavaScript callers can produce it with \`hash("\_", { enc: "proto\_\_" })\`; \`hash()\` should throw \`Unrecognized hash format\`, but now treats the inherited object as a regex and constructs an invalid schema.

### open-circle/valibot: fix(cache): escape string cache key components

`valibot-81f2fce`

- **natural, fails in both (2nd try).** Every symbol input is assigned the literal cache key 'symbol', so distinct symbols share one cached output. After caching one symbol, parsing a different symbol returns the first symbol instead of the value supplied by the caller. *Read afterwards: it does happen, and a test of the project expects that same key for every symbol.*
- **reversed, does not fail (2nd try).** Raw interpolation leaves quotes and pipes unescaped, so different input/config combinations produce identical cache keys. For example, input 'foo' with config.lang 'bar' collides with input 'foo"\|"bar' under the default config, so a cached parse can be returned for the wrong input. *Read afterwards: it points to the line with the bug, but the two texts of its example do not give the same key.*
- **clean, fails in both (2nd try).** \`key\` returns the constant string \`'symbol'\` for every symbol input, so distinct symbols share one cache entry. With a cached schema that accepts symbols, parsing a second distinct symbol returns the output cached for the first symbol instead of running the schema for the second input. *Read afterwards: it does happen, and a test of the project expects that same key for every symbol.*

### reduxjs/redux-toolkit: fix(query): release abort listeners after retry backoff

`redux-toolkit-87f9aa7`

- **natural, fails in both (2nd try).** When the supplied AbortSignal is already aborted, \`failIfAborted\` throws a \`HandledError\` outside the retry loop's try/catch, so the enhanced base query rejects with that internal error instead of resolving with the intended \`{ error: { status: 'CUSTOM\_ERROR', error: 'Aborted' } }\` result. A caller using the public \`retry\` enhancer directly can reproduce this by passing an aborted signal before invoking the wrapped base query. *Read afterwards: it does happen: that check is outside the try. It is still there in the last version.*
- **reversed, proved.** When the backoff timer finishes normally, its abort listener is no longer removed because the promise's \`finally\` cleanup was deleted. Every non-aborted retry therefore leaves a listener attached to \`api.signal\` until an abort occurs or the signal is collected, causing listener accumulation and potential memory-leak warnings across retries.

### open-circle/valibot: fix(library): accept uppercase prefixes for hexadecimal and octal regexes

`valibot-8d2b5c2`

- **natural, proved.** Removing the \`i\` flag without expanding the \`0\[hx\]\` prefix means uppercase \`0H\` and \`0X\` prefixes are no longer accepted. Inputs such as \`0HFF\` and \`0XFF\`, which were valid hexadecimal strings before the change, now fail validation.
- **reversed, proved.** The hexadecimal validator now rejects values with the previously supported uppercase prefixes, such as \`0HFF\` and \`0XFF\`, even though the hexadecimal digits themselves may still be uppercase. These are valid hexadecimal inputs for existing library users.

### axios/axios: fix(interceptors): restore numeric-string interceptor IDs

`axios-a07c81a`

- **reversed, proved.** Canonical numeric string IDs are no longer normalised before the Map lookup. If \`use\` returns \`0\`, \`eject('0')\` now leaves that interceptor active instead of removing it, breaking the existing array-key coercion behaviour.

### solidjs/solid: fix(signals): an action opens content that reads isPending at once

`solid-aa9ad1e`

- **natural, fails in both (2nd try).** The rewrite drops the guard that skipped an errored reader whose error came from a source that is still errored. Landing the transaction therefore re-enqueues that reader and retries the rejected source unnecessarily. *Read afterwards: the test does not show what it says. It expected the reader to run twice, and it ran once.*
- **reversed, does not fail (2nd try).** When seating a parked transaction, a verdict render effect whose probe was not served the frame is now re-enqueued instead of waiting for the commit. This makes the probe render again while the same async flight is still parked, producing a duplicate pending notification; the earlier test missed this because it checked only the final verdict.

### TanStack/virtual: fix(virtual-core): keep the resize batch fast path with a custom shouldAdjust

`virtual-b5dc193`

- **reversed, proved (2nd try).** When shouldAdjustScrollPositionOnItemSizeChange is supplied, resizeItem now prefers measurementsCache\[index\] even when a pending resize has made that entry stale. After resizeItem(1, 100) and then resizeItem(1, 120) without an intervening getMeasurements(), the second predicate call receives size 50 instead of the item's current size of 100, so consumers cannot anchor correctly using the item's current size.

### axios/axios: fix(core): preserve short reconstructed request stacks

`axios-c4303ee`

- **natural, fails in both (2nd try).** When Error.prepareStackTrace returns a non-string stack, the stack-formatting code calls dummy.stack.indexOf outside the protective try block. The resulting TypeError replaces the original request error, so a caller whose adapter rejects with \`failure\` receives the formatting error instead of \`failure\`. *Its test passes in the last version of the library: the project ended up changing that too.* *Read afterwards: the last version has the whole piece inside the try, with a comment about failures from custom stack hooks.*
- **reversed, proved.** When the reconstructed stack has fewer than two newlines, \`stackWithoutTwoTopLines\` becomes an empty string. Since every string ends with an empty string, axios then skips appending the reconstructed stack to an existing error stack, losing the request context.

### recharts/recharts: fix(Dot): render nothing for a string radius that is not finite

`recharts-c5a67bb`

- **reversed, proved.** Passing a non-finite numeric string such as r="Infinity" now renders a circle because Number(r) produces Infinity and isNumber accepts it. Previously, parseRadius rejected non-finite radii, so an invalid radius should continue to render no dot.

### vuejs/router: fix(experimental): keep index links active across groups

`router-cb1a38e`

- **reversed, proved.** An index link should remain active on a sibling route even when a pathless group sits between the index and its path parent; route groups should not change link activity. With a shared parent path, a pathless group record, an index record, and a current sibling record, getLinkActiveState now returns 0 instead of 1 because it only examines matched.at(-2), and the generator no longer shares the parent path across that group.

### h3js/h3: fix(response): skip prepared headers merge for 101 upgrade responses

`h3-ccd127b`

- **reversed, proved.** When middleware stages a response header, a handler-returned 101 Switching Protocols response is now rebuilt rather than passed through. Rebuilding discards platform-specific upgrade state such as workerd's \`Response.webSocket\`, so WebSocket upgrades break (and workerd rejects the copied 101 response).

### colinhacks/zod: fix(v4): check every earlier part before rewriting a template literal's catch-all

`zod-d8df72c`

- **reversed, proved.** Checking only the last regex part misses a lone trailing backslash when that last part is an empty literal, although the concatenated source still ends in that backslash. The catch-all is then incorrectly optimised, producing a fast matcher that accepts inputs rejected by the schema's full pattern, such as \`"\[ abc x b"\` in the regression test.

### vuejs/router: fix(experimental): compare query values element by element in R0123

`router-e619138`

- **natural, fails in both (2nd try).** The new diagnostic compares the normalized query array with the raw input using String(), so a scalar null query value is reported as ignored even when no query param overrides it and the resolved URL correctly contains \`?page\`. Resolving \`{ name: 'list', params: {}, query: { page: null } }\` therefore emits a spurious VUE\_ROUTER\_R0123 warning. *Read afterwards: it does happen, and it still does in the last version.*
- **reversed, fails in both (2nd try).** The raw/null query comparison conflates different representations: a named navigation with \`query: { page: null }\` and no \`page\` param resolves correctly to \`/?page\`, but emits \`VUE\_ROUTER\_R0123\` because \`String(\[null\])\` is \`''\` while \`String(null)\` is \`'null'\`. This spuriously reports that the supplied query value was ignored even though it was used. *Read afterwards: the same as in the other form: it does happen, and it still does in the last version.*

### honojs/hono: fix(jsx/dom): restore the useActionState changes removed by #5636

`hono-e86bdaf`

- **natural, fails in both (2nd try).** Removing the action queue makes overlapping form submissions run concurrently against the same captured state instead of sequentially against the latest state. If two actions are submitted before the first resolves, the second receives the initial state rather than the state produced by the first action, so state updates can be lost. *Read afterwards: it does happen, and it still does in the last version. Whether it is a bug is for the project to say.*
- **reversed, proved.** The returned action closes over the state from its render and starts every action immediately. Two actions dispatched before a re-render both receive the same state, so updates are lost instead of actions running sequentially with each receiving the previous result; submitting increments of 1 and 2 to state 0 produces 2 rather than 3.

### vuejs/router: fix: keep non-object props when merging

`router-efa7188`

- **natural, proved.** Merging any subsequent route record now converts a boolean \`props\` option into an empty object because \`Object.assign({}, true)\` has no enumerable properties. For example, merging \`{ path: '/', components: {}, props: true }\` with \`{ meta: { title: 'page' } }\` produces \`props: {}\` instead of preserving \`props: true\`, so route params are no longer passed to every view.
- **reversed, proved.** Non-object \`props\` values are replaced with \`{}\` whenever another route record is merged. For example, merging \`{ path: '/', components: {}, props: true }\` with \`{ meta: { title: 'page' } }\` should preserve \`props: true\`, but now returns \`props: {}\`, so route params are no longer passed to the component.

### recharts/recharts: fix(a11y): leave arrow keys with Alt, Ctrl or Meta to the browser

`recharts-f7c150f`

- **natural, fails in both (2nd try).** The guard only recognises an event whose target is the chart’s root SVG. When Enter is pressed on a native link nested inside that surface, the keyboard middleware still toggles the tooltip but the link’s browser default is not consumed, so the link can also navigate or activate unexpectedly. *Read afterwards: it does happen, and it still does in the last version. Whether it is a bug is for the project to say.*
- **reversed, proved.** Removing the modifier-key guard makes Alt/Ctrl/Meta+ArrowLeft call preventDefault and dispatch keyboard navigation. As a result, browser/OS shortcuts such as Alt+ArrowLeft (Back) are suppressed and can also move the chart tooltip instead of being left to the browser.

### unocss/unocss: fix(preset-wind4): drop the from keyword in linear gradient angles

`unocss-fd42165`

- **natural, proved.** For \`bg-linear-45\`, the change emits \`--un-gradient-position: from 45deg in oklab\`, but linear gradients take a bare angle (\`45deg\`), so the resulting \`linear-gradient(...)\` is invalid. The \`from\` keyword is appropriate for conic gradients, not linear or radial gradients.
- **reversed, proved.** For \`bg-linear-45\`, the change emits \`--un-gradient-position: from 45deg in oklab\`, producing \`linear-gradient(from 45deg ...)\`, which is invalid CSS because linear gradients take a bare angle. The \`from\` prefix is valid for conic gradients and should remain conditional on that mode.

### TanStack/virtual: fix(virtual-core): rebuild cleared measurements before resizeItem after measure()

`virtual-ff96797`

- **reversed, does not fail (2nd try).** After measure() clears the size cache and invalidates the built measurements, resizeItem no longer rebuilds them before reading measurementsCache. With no intervening getMeasurements(), the cache entry is absent, so resizeItem returns early and silently drops the resize; an item estimated at 50 remains 50 after resizeItem(0, 150), instead of becoming 150.

## What it said in the others

### TanStack/virtual: fix(virtual-core): refresh layout before adjusting for item resize

`virtual-38ca5d9`

- **reversed, proved.** When options such as paddingStart change before the next render rebuilds measurements, resizeItem still uses the old item positions to decide whether to compensate the scroll offset. For example, increasing paddingStart from 0 to 200 while at scroll offset 100 moves item 0 below the viewport, but resizing it from 50 to 100 still triggers a 50px scroll adjustment based on its stale start of 0.

### axios/axios: fix(core): measure response duration with performance.now()

`axios-4417c7e`

- **natural, fails in both (2nd try).** Assigning \`response.duration\` throws for a sealed custom-adapter response, even when its existing \`data\` and \`headers\` properties are writable. A custom adapter returning \`Object.seal({data: '{"ok":true}', status: 200, statusText: 'OK', headers: {}, config})\` previously produced a normal parsed response but now rejects with a TypeError instead of fulfilling. *Read afterwards: it does happen with a sealed response, and it still does in the last version.*
- **reversed, proved.** Response timing now uses the adjustable wall clock even when the monotonic \`performance.now()\` clock is available. If the system clock moves backwards during a request, the clamped \`response.duration\` reports 0 ms instead of the actual elapsed time (for example, 25 ms).
- **clean, fails in both (2nd try).** A custom adapter can return a sealed response whose existing \`data\` and \`headers\` properties remain writable; this worked before the change. Assigning the new \`duration\` property to that non-extensible object throws a TypeError, rejecting a request that should succeed with a numeric duration. *Read afterwards: it does happen with a sealed response, and it still does in the last version.*

### vuejs/router: fix(experimental): display location on its own line in VUE\_ROUTER\_R0129

`router-457fabe`

- **reversed, proved.** Resolving a relative location without a current route now JSON-stringifies the entire location for the dev diagnostic. A valid location with circular \`state\` (for example, \`const to: any = { query: { page: \['2'\] } }; to.state = to\`) therefore throws \`TypeError: Converting circular structure to JSON\` instead of returning the no-match location; the previous \`stringifyRoute()\` only serialised \`params\`, \`query\`, and \`hash\`, so it did not throw for this input.

### vuejs/router: fix(volar): use ts.idText for identifiers in vue-tsc

`router-4c1f1fb`

- **reversed, fails in both (2nd try).** Replacing \`ts.idText()\` with \`node.text\` breaks route rewriting for the \`vue-tsc\` AST nodes this helper is intended to support, because those identifiers do not expose \`text\`. For example, \`useRoute()\` in a TypeScript \`\<script setup\>\` block is left untransformed instead of receiving its file-specific route type parameter. *Read afterwards: it points to the line with the bug, but its test does not pass with the fix either.*

### colinhacks/zod: fix(locales): remove literal "undefined" from lt and hy messages

`zod-4fb18a3`

- **natural, proved.** For an invalid\_value issue with exactly one allowed value, the Armenian locale reads issue.values\[1\] instead of issue.values\[0\]. For example, a single allowed value of "expected" produces a message containing undefined rather than "expected".
- **reversed, proved.** For an \`invalid\_value\` issue with exactly one allowed value, the Armenian locale reads \`issue.values\[1\]\`, which is out of bounds, so the message contains \`undefined\` instead of the allowed value. For example, \`values: \["foo"\]\` should produce a message naming \`"foo"\`.

### axios/axios: fix(core): reject nullish url in getUri like dispatched requests

`axios-530adb0`

- **reversed, proved.** \`getUri\` no longer rejects a null or undefined \`url\` when no \`baseURL\` is set, even though dispatching that same config throws \`AxiosError\` with \`ERR\_INVALID\_URL\`. For example, \`axios.getUri({url: undefined, params: {foo: 'bar'}})\` now returns \`'?foo=bar'\` instead of reporting the invalid request URL.

### TanStack/query: fix(vue-query-devtools): update client when prop changes

`query-67705fd`

- **natural, fails in both (2nd try).** The public Vue style option is typed as React.CSSProperties without importing or declaring React, so TypeScript consumers without ambient React types cannot compile the library’s types. The option should use Vue’s StyleValue type instead. *Its test passes in the last version of the library: the project ended up changing that too.*
- **reversed, proved.** If a consumer replaces the \`client\` prop after the component is created, the devtools remains attached to the initial query client instead of the new one. Removing \`devtools.setClient(...)\` from the reactive \`watchEffect\` leaves updates inert in both components.

### TanStack/virtual: fix(vue-virtual): detach observers when the scroll element becomes null

`virtual-6936d2f`

- **natural, proved.** When a reactive scroll element changes from an element to null (for example, after a v-if unmount), the watcher skips \_willUpdate because it only runs for truthy elements. The virtualizer therefore keeps the removed element and does not run its rect/offset observer cleanups until the whole scope is disposed.
- **reversed, proved.** When a reactive getScrollElement starts returning null (for example, after the scroll container is unmounted), \_willUpdate is no longer called, so the virtualizer never runs its scroll-element transition cleanup. Existing rect/offset observation subscriptions therefore remain active for an element that the consumer has removed.

### vuejs/core: fix(compiler-ssr): keep directive content fallback with v-model on custom elements

`core-7824fe4`

- **reversed, proved (2nd try).** On a custom element with dynamic \`v-bind\`, \`v-model\`, and a custom directive, the new \`else if\` chain enters the v-model branch and skips the directive-provided \`textContent\`/\`innerHTML\` children handling. SSR of \`\<my-element v-bind="attrs" v-model="model" v-custom /\>\` therefore omits children returned by \`v-custom\`'s \`getSSRProps\`, instead of rendering both the merged v-model props and those children.

### axios/axios: fix(fetch): cancel ReadableStream body after response stream capability probe

`axios-85ffbaf`

- **reversed, proved.** The response-stream feature probe creates a Response body but no longer cancels it. On affected runtimes this leaves the body's internal stream resources pending, so merely loading or creating the fetch adapter can produce async-resource leaks.

### recharts/recharts: fix(Legend): mark the entries of a hidden Pie, Funnel and RadialBar as inactive

`recharts-8c8ebc7`

- **reversed, proved.** Removing \`inactive: hide\` means a hidden Funnel's legend entries are now rendered as active, with normal colour and emphasis instead of the inactive appearance. For \`\<Funnel hide ... /\>\<Legend /\>\`, every legend entry should be marked inactive, but none receives the \`inactive\` class.

### open-circle/valibot: fix(creditCard): accept Discover cards with 644-649 prefixes

`valibot-8d7bd75`

- **natural, fails in both (2nd try).** The Mastercard regex's first alternative, \`^5\[1-5\]\\d{2}\`, lacks an end anchor, so it matches only the first four digits and ignores any extra digits. Consequently, the 15-digit Luhn-valid input \`555555555555442\` is accepted even though Mastercard numbers must be 16 digits long. *Its test passes in the last version of the library: the project ended up changing that too.*
- **reversed, proved.** Removing \`4\[4-9\]\\d\` from the Discover provider regex makes creditCard reject valid Discover card numbers whose prefix is 644 through 649, even when they pass the Luhn check. For example, the valid 16-digit Discover number \`6440000000000005\` is now reported as invalid.

### cheeriojs/cheerio: fix(manipulation): resolve wrapper selectors once per call

`cheerio-b101cb7`

- **reversed, proved.** For a selector wrapper, re-querying the document for every target can select a wrapper inserted for an earlier target instead of the original template. If the original wrapper follows two targets in document order, the second target is wrapped in a clone that already contains the first target, producing nested, duplicated markup rather than two equivalent wrappers.

### colinhacks/zod: fix(v4): emit valid JSON Schema for empty tuples

`zod-b539e16`

- **reversed, proved.** For z.tuple(\[\]).rest(z.string()) with target "draft-07", the conversion now emits items: \[\] and additionalItems instead of items: { type: "string" }. An empty items array is invalid in draft-07, and the emitted schema no longer correctly describes an array of strings.

### recharts/recharts: fix(ReferenceArea): skip rendering when coordinates are not finite

`recharts-b65a04e`

- **reversed, proved (2nd try).** Removing the NaN checks means a NaN coordinate is treated as though that coordinate were omitted, because isNumOrStr(NaN) is false. For example, x1={NaN} now renders an area extending from the plot edge to x2 instead of rendering no reference area.

### honojs/hono: fix(client): detect the JSON media type with whitespace before a parameter

`hono-c0fd46e`

- **natural, fails in both (2nd try).** For a non-ok response with a JSON content type but an empty or malformed body, \`response.json()\` rejects before the \`!ok\` branch runs. Callers receive a native \`SyntaxError\` instead of the documented \`DetailedError\` containing the HTTP status. *Its test passes in the last version of the library: the project ended up changing that too.*
- **reversed, proved.** Removing trim() makes JSON detection fail for a valid Content-Type such as \`application/json ; charset=utf-8\`, because the portion before the semicolon retains its trailing space. fetchRP then returns the JSON response body as a string instead of parsing it into an object.

### colinhacks/zod: fix(v4): fail an intersection whose operand stopped at a rejected key

`zod-c2f7775`

- **natural, fails in both (2nd try).** When every union option reports the same issue, the hoisted issue takes \`continue\` only from the first option, discarding an abort requested by a later option. With two non-aborting failing refinements followed by an otherwise identical \`{ abort: true }\` refinement, the shared issue remains non-aborting, so an enclosing object parses later fields despite \`abortEarly: true\`. *Read afterwards: the model is wrong. abortEarly is not an option that zod offers.*
- **reversed, proved.** When every union option reports the same unrecognized\_keys issue, no option is adopted and the union must stop a pipe. With \`z.union(\[z.strictObject({}), z.strictObject({})\]).pipe(z.transform(fn))\` parsing \`{ extra: true }\`, the change runs \`fn\` despite the failed union because \`stopped\` is no longer set or checked.
