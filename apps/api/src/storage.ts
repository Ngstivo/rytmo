export interface PrivateBucket {
	head(key: string): Promise<unknown>;
	put(key: string, body: ArrayBuffer): Promise<unknown>;
	get(key: string): Promise<{ arrayBuffer(): Promise<ArrayBuffer> } | null>;
}

function objectKey(tenantId: string, documentId: string) {
	const uuid = /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i;
	if (!uuid.test(tenantId) || !uuid.test(documentId))
		throw new Error("Invalid storage identifier");
	return `tenants/${tenantId.toLowerCase()}/documents/${documentId.toLowerCase()}`;
}

// Call only after membership and document authorization in the service layer.
export function documentStore(bucket: PrivateBucket, tenantId: string) {
	return {
		async write(documentId: string, body: ArrayBuffer) {
			await bucket.put(objectKey(tenantId, documentId), body);
		},
		async read(documentId: string) {
			const object = await bucket.get(objectKey(tenantId, documentId));
			return object ? object.arrayBuffer() : null;
		},
	};
}

export async function storageReady(bucket?: PrivateBucket) {
	if (!bucket) return false;
	let timer: ReturnType<typeof setTimeout> | undefined;
	try {
		// A missing marker is a successful HEAD request on an empty bucket.
		await Promise.race([
			bucket.head("_system/readiness"),
			new Promise((_, reject) => {
				timer = setTimeout(() => reject(new Error("Timeout")), 3000);
			}),
		]);
		return true;
	} catch {
		return false;
	} finally {
		clearTimeout(timer);
	}
}
