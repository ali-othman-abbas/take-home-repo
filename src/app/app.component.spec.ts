import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { AppComponent } from './app.component';
import { CrApiService } from '../api/cr-api.service';
import { CrDetailComponent } from '../components/cr-detail/cr-detail.component';
import { CrListComponent } from '../components/cr-list/cr-list.component';

const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

describe('AppComponent additions', () => {
	it('shows the empty-selection prompt until a CR is selected', async () => {
		TestBed.configureTestingModule({ imports: [AppComponent] });
		await TestBed.compileComponents();
		TestBed.inject(CrApiService).latencyMs = 0;

		const fixture = TestBed.createComponent(AppComponent);
		fixture.detectChanges();
		await flush();
		fixture.detectChanges();

		expect(fixture.nativeElement.textContent).toContain('select a change request');
		expect(fixture.nativeElement.querySelector('app-cr-detail')).toBeNull();
	});

	it('updates the list row when the selected CR is approved', async () => {
		TestBed.configureTestingModule({ imports: [AppComponent] });
		await TestBed.compileComponents();
		TestBed.inject(CrApiService).latencyMs = 0;

		const fixture = TestBed.createComponent(AppComponent);
		fixture.detectChanges();
		await flush(); // load list
		const list = fixture.debugElement.query(By.directive(CrListComponent)).componentInstance as CrListComponent;
		list.select.emit('CR-1');
		fixture.detectChanges();
		await flush(); // load selected detail

		const detail = fixture.debugElement.query(By.directive(CrDetailComponent)).componentInstance as CrDetailComponent;
		await detail.approve();
		fixture.detectChanges();

		const row = Array.from(fixture.nativeElement.querySelectorAll('.cr-list__row')).find((element: Element) =>
			element.textContent.includes('CR-1'),
		) as Element;
		expect(row.textContent).toContain('APPROVED');
	});

	it('updates the list row when the selected CR is rejected', async () => {
		TestBed.configureTestingModule({ imports: [AppComponent] });
		await TestBed.compileComponents();
		TestBed.inject(CrApiService).latencyMs = 0;

		const fixture = TestBed.createComponent(AppComponent);
		fixture.detectChanges();
		await flush(); // load list
		const list = fixture.debugElement.query(By.directive(CrListComponent)).componentInstance as CrListComponent;
		list.select.emit('CR-1');
		fixture.detectChanges();
		await flush(); // load selected detail

		const detail = fixture.debugElement.query(By.directive(CrDetailComponent)).componentInstance as CrDetailComponent;
		detail.rejectControl.setValue('Insufficient supporting details');
		await detail.reject();
		fixture.detectChanges();

		const row = Array.from(fixture.nativeElement.querySelectorAll('.cr-list__row')).find((element: Element) =>
			element.textContent.includes('CR-1'),
		) as Element;
		expect(row.textContent).toContain('REJECTED');
	});
});
