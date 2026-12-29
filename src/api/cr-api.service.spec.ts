import { CrApiService } from './cr-api.service';
import { users } from './fixtures';

describe('CrApiService transitions', () => {
	it('does not store an approval when its simulated request fails', async () => {
		const api = new CrApiService();
		const before = await api.getChangeRequest(users.approver, 'CR-1');
		api.failNext = true;

		await expect(api.approve(users.approver, 'CR-1', '2026-12-29T10:00:00.000Z')).rejects.toThrow('Network error');

		const afterFailure = await api.getChangeRequest(users.approver, 'CR-1');
		expect(afterFailure.status).toBe(before.status);
		expect(afterFailure.audit).toEqual(before.audit);

		const afterRetry = await api.approve(users.approver, 'CR-1', '2026-12-29T10:01:00.000Z');
		expect(afterRetry.status).toBe('APPROVED');
		expect(afterRetry.audit.filter((entry) => entry.action === 'APPROVE')).toHaveLength(1);
	});
});
