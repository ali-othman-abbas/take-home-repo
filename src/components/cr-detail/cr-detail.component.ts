import { Component, Input, Output, OnChanges, EventEmitter } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormControl, ReactiveFormsModule, Validators } from '@angular/forms';
import { CrApiService } from '../../api/cr-api.service';
import { SessionService } from '../../session/session.service';
import { CrDetail, TimelineEntry } from '../../models/cr.models';
import { idle, loading, ViewState } from '../../common/view-state';
import { computeDiff, DiffRow } from '../diff.util';
import { formatMoney } from '../../common/money.util';
import { canApprovePolicy } from '../../common/permissions';
import { CrStatusUpdated } from '../../common/types';

/**
 * Change Request DETAIL page: loads a CR and renders the diff/preview, the approval timeline, and
 * permission-aware Approve/Reject actions. `load`, the diff binding, and the template skeleton are
 * provided; the timeline ordering, permission gating, actions, and reject validation are yours.
 */
@Component({
	selector: 'app-cr-detail',
	standalone: true,
	imports: [CommonModule, ReactiveFormsModule],
	templateUrl: './cr-detail.component.html',
})
export class CrDetailComponent implements  OnChanges {
	@Input() id!: string;
  @Output() crStatusChanged = new EventEmitter<CrStatusUpdated>();

	state: ViewState<CrDetail> = idle();
	submitting = false;
	actionError?: string;
	// TODO: add validation so the form is invalid until a reason is entered.
  rejectControl = new FormControl('', {
    nonNullable: true,
    validators: [Validators.required, Validators.pattern(/\S/)]
  });

	constructor(private readonly api: CrApiService, private readonly session: SessionService) {}

	ngOnChanges(): void {
		void this.load();
	}

	// ngOnChanges(changes: SimpleChanges): void {
	//   console.log("change occured: ", this.id)
	// }


	async load(): Promise<void> {
		this.state = loading();
		this.actionError = undefined;
		try {
			const detail = await this.api.getChangeRequest(this.session.user, this.id);
			this.state = { status: 'loaded', data: detail };
		} catch (err) {
			this.state = { status: 'error', data: null, error: (err as Error).message };
		}
	}

	get detail(): CrDetail | null {
		return this.state.data;
	}

	get diff(): DiffRow[] {
		return this.detail ? computeDiff(this.detail.baselineLineItems, this.detail.proposedLineItems) : [];
	}

	/** Approval timeline, oldest-first. */
	get timeline(): TimelineEntry[] {
		// TODO: return the audit entries ordered chronologically (oldest first) (done).
    if(this.detail === null) {
      return []
		}
		return [...this.detail.audit].sort((te1, te2) => Date.parse(te1.at) - Date.parse(te2.at))
	}

	/** Whether the current user may approve the loaded CR. */
	get canApprove(): boolean {
		// NOTE: this only looks at the CR status. The UI must also respect the user's permissions.
		return this.detail?.status === 'PENDING_APPROVAL' && canApprovePolicy(this.session.user);
	}

	get canReject(): boolean {
		return this.detail?.status === 'PENDING_APPROVAL' && canApprovePolicy(this.session.user);
	}

	fmt(amount: number): string {
		return this.detail ? formatMoney(amount, this.detail.currency) : String(amount);
	}

	async approve(): Promise<void> {
		// TODO: perform the approve action through the API and reflect the outcome in the view. (done)
		// just in case of a double submit somehow
    if (this.submitting) {
      return
		}
		this.actionError = null
		// just in case
		if (!this.canApprove) {
		  this.actionError = "you don't have permission to approve"
      return
		}
    this.submitting = true;
    try {
      const updated = await this.api.approve(this.session.user, this.id, new Date().toISOString());
      this.state.data = updated;
      this.crStatusChanged.emit({
        id: updated.id,
        status: 'APPROVED',
      });
    } catch (err) {
      this.actionError = (err as Error).message;
    }
    this.submitting = false;
	}

	async reject(): Promise<void> {
		// TODO: require a valid rejectControl, then perform the reject action through the API and
		//       reflect the outcome in the view. (done)
		// just in case of a double submit somehow
    if (this.submitting) {
      return
		}
		this.actionError = null
		// just in case
		if (!this.canReject) {
      this.actionError = "you don't have permission to reject"
      return
		}
		if (this.rejectControl.value.trim() === '') {
      this.actionError = 'spaces as a rejection reason are not allowed'
      return;
		}
		this.actionError = null
		this.submitting = true;
		this.rejectControl.disable()
    try {
      const reason = this.rejectControl.value.trim()
      const updated = await this.api.reject(
        this.session.user,
        this.id,
        new Date().toISOString(),
        reason);
      this.state.data = updated;
      this.crStatusChanged.emit({
        id: updated.id,
        status: 'REJECTED',
      });
    } catch (err) {
      this.actionError = (err as Error).message;
    }
    this.submitting = false;
    this.rejectControl.enable()
	}
}
