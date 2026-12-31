export interface Answered { key: string; case: string; form: 'natural' | 'reversed' | 'clean'; testPath: string; answer?: { bug: boolean; where: string; what: string; test: string } }
