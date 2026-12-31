/** A limit that is checked before spending and not after: it stops while the next call could still go over it. */
export class Budget {
  readonly limit: number
  readonly perCall: number
  #spent = 0
  constructor(limit: number, perCall: number) { this.limit = limit; this.perCall = perCall }
  get spent(): number { return this.#spent }
  /** Could one more call, the largest that is allowed, go over the limit? */
  get closed(): boolean { return this.#spent + this.perCall > this.limit }
  spend(tokens: number): void {
    if (!Number.isFinite(tokens) || tokens < 0) throw new Error(`${tokens} is not an amount of tokens`)
    this.#spent += tokens
  }
}
