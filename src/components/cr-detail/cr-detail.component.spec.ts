import { ComponentFixture, TestBed } from '@angular/core/testing';
import { CrDetailComponent } from './cr-detail.component';
import { SessionService } from '../../session/session.service';
import { users } from '../../api/fixtures';
import { ReqUser } from '../../models/cr.models';
import { CrApiService } from '../../api/cr-api.service';

const flush = () => new Promise((r) => setTimeout(r, 0));

async function render(
	user: ReqUser,
	id: string,
): Promise<ComponentFixture<CrDetailComponent>> {
	TestBed.configureTestingModule({
		imports: [CrDetailComponent],
		providers: [{ provide: SessionService, useValue: { user } }],
	});
	await TestBed.compileComponents();
	const fixture = TestBed.createComponent(CrDetailComponent);
	fixture.componentRef.setInput('id', id);
	fixture.detectChanges(); // ngOnInit -> load()
	await flush(); // let the mock API resolve
	fixture.detectChanges(); // render the loaded state
	return fixture;
}

describe('CrDetailComponent', () => {
	it('loads and renders the change request title', async () => {
		const fixture = await render(users.approver, 'CR-1');
		expect(fixture.nativeElement.querySelector('.cr-detail__header h2').textContent).toContain('Add 1 unit of SKU-A');
	});

	it('does not render Approve for a read-only viewer on a pending CR', async () => {
		const fixture = await render(users.viewer, 'CR-1'); // viewer: cr_r_o only; CR-1 is PENDING_APPROVAL
		expect(fixture.nativeElement.querySelector('.cr-actions__approve')).toBeNull();
	});

	it('renders the timeline oldest first', async () => {
		const fixture = await render(users.approver, 'CR-1');
		const actions = Array.from(
			fixture.nativeElement.querySelectorAll('.cr-timeline__action'),
			(element: Element) => element.textContent.trim(),
		);

		expect(actions).toEqual(['CREATE', 'SUBMIT', 'SEND_FOR_APPROVAL']);
	});

	it('keeps Approve disabled while a slow request is in flight and updates on success', async () => {
		const fixture = await render(users.approver, 'CR-1');
		TestBed.inject(CrApiService).latencyMs = 25;
		const component = fixture.componentInstance;
		const emit = jest.spyOn(component.crStatusChanged, 'emit');

		const request = component.approve();
		fixture.detectChanges();
		expect(component.submitting).toBe(true);
		expect(fixture.nativeElement.querySelector('.cr-actions__approve').disabled).toBe(true);

		await request;
		fixture.detectChanges();
		expect(component.detail?.status).toBe('APPROVED');
		expect(emit).toHaveBeenCalledWith({ id: 'CR-1', status: 'APPROVED' });
		expect(component.submitting).toBe(false);
	});

	it('shows the API error and keeps the displayed CR unchanged when approval fails', async () => {
		const fixture = await render(users.approver, 'CR-1');
		TestBed.inject(CrApiService).failNext = true;
		const component = fixture.componentInstance;

		await component.approve();
		fixture.detectChanges();

		expect(component.detail?.status).toBe('PENDING_APPROVAL');
		expect(fixture.nativeElement.querySelector('.cr-actions__error').textContent).toContain('Network error');
	});

	it('rejects with a trimmed reason and updates the CR on success', async () => {
		const fixture = await render(users.approver, 'CR-1');
		const component = fixture.componentInstance;
		const emit = jest.spyOn(component.crStatusChanged, 'emit');
		component.rejectControl.setValue('  Duplicate request  ');

		await component.reject();
		fixture.detectChanges();

		expect(component.detail?.status).toBe('REJECTED');
		expect(component.detail?.audit[component.detail.audit.length - 1].note).toBe('Duplicate request');
		expect(emit).toHaveBeenCalledWith({ id: 'CR-1', status: 'REJECTED' });
	});

	it('shows the API error when rejection fails and re-enables the reason field', async () => {
		const fixture = await render(users.approver, 'CR-1');
		TestBed.inject(CrApiService).failNext = true;
		const component = fixture.componentInstance;
		component.rejectControl.setValue('Insufficient details');

		await component.reject();
		fixture.detectChanges();

		expect(component.detail?.status).toBe('PENDING_APPROVAL');
		expect(component.rejectControl.enabled).toBe(true);
		expect(fixture.nativeElement.querySelector('.cr-actions__error').textContent).toContain('Network error');
	});

	it('reports a whitespace-only rejection and does not call the API', async () => {
		const fixture = await render(users.approver, 'CR-1');
		const component = fixture.componentInstance;
		const reject = jest.spyOn(TestBed.inject(CrApiService), 'reject');
		component.rejectControl.setValue('   ');

		await component.reject();
		fixture.detectChanges();

		expect(reject).not.toHaveBeenCalled();
		expect(fixture.nativeElement.querySelector('.cr-actions__error').textContent).toContain('spaces as a rejection reason are not allowed');
	});

	it('blocks direct approve and reject calls for a user without approval permission', async () => {
		const fixture = await render(users.viewer, 'CR-1');
		const component = fixture.componentInstance;
		const api = TestBed.inject(CrApiService);
		const approve = jest.spyOn(api, 'approve');
		const reject = jest.spyOn(api, 'reject');
		component.rejectControl.setValue('Valid reason');

		await component.approve();
		fixture.detectChanges();
		expect(fixture.nativeElement.querySelector('.cr-actions__error').textContent).toContain(
			"you don't have permission to approve",
		);

		await component.reject();
		fixture.detectChanges();
		expect(fixture.nativeElement.querySelector('.cr-actions__error').textContent).toContain(
			"you don't have permission to reject",
		);

		expect(approve).not.toHaveBeenCalled();
		expect(reject).not.toHaveBeenCalled();
	});

	it('blocks direct approve and reject calls when the CR is not pending approval', async () => {
		const fixture = await render(users.approver, 'CR-2'); // CR-2 is APPLIED
		const component = fixture.componentInstance;
		const api = TestBed.inject(CrApiService);
		const approve = jest.spyOn(api, 'approve');
		const reject = jest.spyOn(api, 'reject');
		component.rejectControl.setValue('Valid reason');

		await component.approve();
		await component.reject();

		expect(approve).not.toHaveBeenCalled();
		expect(reject).not.toHaveBeenCalled();
	});

	it('ignores a second approve call while the first request is in flight', async () => {
		const fixture = await render(users.approver, 'CR-1');
		const api = TestBed.inject(CrApiService);
		api.latencyMs = 25;
		const approve = jest.spyOn(api, 'approve');

		const firstRequest = fixture.componentInstance.approve();
		const secondRequest = fixture.componentInstance.approve();
		await Promise.all([firstRequest, secondRequest]);

		expect(approve).toHaveBeenCalledTimes(1);
	});

	it('ignores a second reject call while the first request is in flight', async () => {
		const fixture = await render(users.approver, 'CR-1');
		const component = fixture.componentInstance;
		const api = TestBed.inject(CrApiService);
		api.latencyMs = 25;
		const reject = jest.spyOn(api, 'reject');
		component.rejectControl.setValue('Valid reason');

		const firstRequest = component.reject();
		const secondRequest = component.reject();
		await Promise.all([firstRequest, secondRequest]);

		expect(reject).toHaveBeenCalledTimes(1);
	});
});
