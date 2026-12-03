import { TestBed, ComponentFixture } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting, HttpTestingController } from '@angular/common/http/testing';
import { ReviewEditor } from './review-editor';

describe('Review editor behaviour', () => {
  let fixture: ComponentFixture<ReviewEditor>; let http: HttpTestingController;
  const path = '/api/v1/cities/city/places/place/reviews';
  beforeEach(() => {
    TestBed.configureTestingModule({ imports: [ReviewEditor], providers: [provideHttpClient(), provideHttpClientTesting()] });
    fixture = TestBed.createComponent(ReviewEditor); http = TestBed.inject(HttpTestingController);
    fixture.componentRef.setInput('cityId', 'city'); fixture.componentRef.setInput('placeId', 'place');
  });
  afterEach(() => http.verify());
  it('blocks an empty or whitespace-only review', () => {
    fixture.detectChanges(); const editor = fixture.componentInstance;
    editor.form.setValue({ mode: 'PUT', rating: 5, comment: '   ' }); editor.save();
    expect(editor.form.invalid).toBe(true); http.expectNone(path); expect(editor.pending()).toBe(false);
  });
  it('trims a valid contribution and emits success after the server response', () => {
    fixture.detectChanges(); const editor = fixture.componentInstance; let saved = false;
    editor.saved.subscribe(() => saved = true);
    editor.form.setValue({ mode: 'PUT', rating: 4, comment: '  Useful signs.  ' }); editor.form.markAsDirty(); editor.save();
    const req = http.expectOne(path); expect(req.request.body).toEqual({ rating: 4, comment: 'Useful signs.' });
    expect(saved).toBe(false); expect(editor.pending()).toBe(true); req.flush({});
    expect(saved).toBe(true); expect(editor.hasDraft()).toBe(false);
  });
  it('prevents a repeated click from creating two contributions', () => {
    fixture.detectChanges(); const editor = fixture.componentInstance;
    editor.form.setValue({ mode: 'PUT', rating: 4, comment: 'One contribution.' }); editor.save(); editor.save();
    const requests = http.match(path); expect(requests).toHaveLength(1); requests[0].flush({});
  });
  it('loads an existing representation and sends its original ETag', () => {
    fixture.componentRef.setInput('review', { _id: 'r' }); fixture.detectChanges();
    http.expectOne(path + '/r').flush({ rating: 3, comment: 'Original' }, { headers: { ETag: '"7"' } });
    const editor = fixture.componentInstance; editor.form.controls.comment.setValue('Changed'); editor.save();
    const req = http.expectOne(path + '/r'); expect(req.request.method).toBe('PUT'); expect(req.request.headers.get('If-Match')).toBe('"7"'); req.flush({});
  });
  it('retains the draft on 412 and blocks blind overwrite attempts', () => {
    fixture.componentRef.setInput('review', { _id: 'r' }); fixture.detectChanges();
    http.expectOne(path + '/r').flush({ rating: 3, comment: 'Original' }, { headers: { ETag: '"7"' } });
    const editor = fixture.componentInstance; editor.form.controls.comment.setValue('Keep my draft'); editor.form.markAsDirty(); editor.save();
    http.expectOne(path + '/r').flush({}, { status: 412, statusText: 'Precondition Failed' });
    expect(editor.form.controls.comment.value).toBe('Keep my draft'); expect(editor.hasDraft()).toBe(true); expect(editor.conflict()).toBe(true);
    editor.save(); http.expectNone(path + '/r');
  });
  it('preserves input on a network failure and allows an explicit retry', () => {
    fixture.detectChanges(); const editor = fixture.componentInstance;
    editor.form.setValue({ mode: 'PUT', rating: 5, comment: 'Draft survives.' }); editor.save();
    http.expectOne(path).error(new ProgressEvent('error')); expect(editor.form.controls.comment.value).toBe('Draft survives.');
    expect(editor.pending()).toBe(false); editor.save(); http.expectOne(path).flush({});
  });
});
