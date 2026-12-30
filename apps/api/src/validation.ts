import { z } from "zod";
export class Rejection extends Error {
	constructor(
		public code: string,
		public status: 400 | 403 | 404 | 409 = 400,
	) {
		super(code);
	}
}
export const label = z.string().trim().min(1).max(120);
