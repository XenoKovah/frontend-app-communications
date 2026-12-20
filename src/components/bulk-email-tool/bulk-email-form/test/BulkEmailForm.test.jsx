/**
 * @jest-environment jsdom
 */
import React from 'react';
import { getAuthenticatedHttpClient } from '@edx/frontend-platform/auth';
import MockAdapter from 'axios-mock-adapter';
import {
  render, screen, cleanup, fireEvent, initializeMockApp, getConfig,
} from '../../../../setupTest';
import BulkEmailForm from '..';
import * as bulkEmailFormApi from '../data/api';
import { BulkEmailContext, BulkEmailProvider } from '../../bulk-email-context';
import { formatDate } from '../../../../utils/formatDateAndTime';
import cohortFactory from '../data/__factories__/bulkEmailFormCohort.factory';
import courseModeFactory from '../data/__factories__/bulkEmailFormCourseMode.factory';

jest.mock('../../text-editor/TextEditor');

const appendMock = jest.spyOn(FormData.prototype, 'append');
const dispatchMock = jest.fn();

const tomorrow = new Date();
tomorrow.setDate(new Date().getDate() + 1);
const courseMode = courseModeFactory();

function renderBulkEmailForm() {
  const { cohorts } = cohortFactory.build();
  return (
    <BulkEmailProvider>
      <BulkEmailForm
        courseId="test"
        cohorts={cohorts}
        courseModes={courseMode}
      />
    </BulkEmailProvider>
  );
}

function renderBulkEmailFormContext(value) {
  return (
    <BulkEmailContext.Provider value={[value, dispatchMock]}>
      <BulkEmailForm courseId="test" courseModes={courseMode} />
    </BulkEmailContext.Provider>
  );
}

describe('bulk-email-form', () => {
  beforeAll(async () => {
    await initializeMockApp();
  });
  beforeEach(() => jest.resetModules());
  afterEach(() => cleanup());
  test('it renders', () => {
    render(renderBulkEmailForm());
    expect(screen.getByText('Send email')).toBeTruthy();
  });
  test('it shows a warning when clicking submit', async () => {
    render(renderBulkEmailForm());
    fireEvent.click(screen.getByText('Send email'));
    const warning = await screen.findByText('CAUTION!', { exact: false });
    expect(warning).toBeTruthy();
  });
  test('Prevent form POST if invalid', async () => {
    render(renderBulkEmailForm());
    fireEvent.click(screen.getByText('Send email'));
    expect(await screen.findByRole('button', { name: /continue/i })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /continue/i }));
    expect(await screen.findByText('At least one recipient is required', { exact: false })).toBeInTheDocument();
    expect(await screen.findByText('A subject is required')).toBeInTheDocument();
  });
  test('Shows complete message on completed POST', async () => {
    const axiosMock = new MockAdapter(getAuthenticatedHttpClient());
    axiosMock.onPost().reply(200, {
      course_id: 'test',
      success: true,
    });
    render(renderBulkEmailForm());
    fireEvent.click(screen.getByRole('checkbox', { name: 'Myself' }));
    expect(screen.getByRole('checkbox', { name: 'Myself' })).toBeChecked();
    fireEvent.change(screen.getByRole('textbox', { name: 'Subject' }), { target: { value: 'test subject' } });
    fireEvent.change(screen.getByTestId('textEditor'), { target: { value: 'test body' } });
    fireEvent.click(screen.getByText('Send email'));
    expect(await screen.findByRole('button', { name: /continue/i })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /continue/i }));
    expect(await screen.findByText('Submitting')).toBeInTheDocument();
    expect(await screen.findByText('Email Created')).toBeInTheDocument();
  });
  test('Shows Error on failed POST', async () => {
    const axiosMock = new MockAdapter(getAuthenticatedHttpClient());
    axiosMock.onPost(`${getConfig().LMS_BASE_URL}/courses/test/instructor/api/send_email`).reply(500);
    render(renderBulkEmailForm());
    const subjectLine = screen.getByRole('textbox', { name: 'Subject' });
    const recipient = screen.getByRole('checkbox', { name: 'Myself' });
    fireEvent.click(recipient);
    fireEvent.change(subjectLine, { target: { value: 'test subject' } });
    fireEvent.change(screen.getByTestId('textEditor'), { target: { value: 'test body' } });
    fireEvent.click(screen.getByText('Send email'));
    expect(await screen.findByRole('button', { name: /continue/i })).toBeInTheDocument();
    fireEvent.click(await screen.findByRole('button', { name: /continue/i }));
    expect(await screen.findByText('An error occured while attempting to send the email.')).toBeInTheDocument();
  });
  test('Checking "All learners" disables each learner group', async () => {
    render(renderBulkEmailForm());
    fireEvent.click(screen.getByRole('checkbox', { name: 'All learners' }));
    const verifiedLearners = screen.getByRole('checkbox', { name: 'Learners in the Verified Certificate Track' });
    const auditLearners = screen.getByRole('checkbox', { name: 'Learners in the Audit Track' });
    const { cohorts } = cohortFactory.build();
    cohorts.forEach(cohort => expect(screen.getByRole('checkbox', { name: `Cohort: ${cohort}` })).toBeDisabled());
    expect(verifiedLearners).toBeDisabled();
    expect(auditLearners).toBeDisabled();
  });
  test('"Students who completed the class" is sent as an exclusion target', async () => {
    const postBulkEmailInstructorTask = jest.spyOn(bulkEmailFormApi, 'postBulkEmailInstructorTask');
    render(renderBulkEmailForm());
    fireEvent.click(screen.getByRole('checkbox', { name: 'All learners' }));
    fireEvent.click(screen.getByRole('checkbox', { name: 'Students who completed the class.' }));
    fireEvent.change(screen.getByRole('textbox', { name: 'Subject' }), { target: { value: 'test subject' } });
    fireEvent.change(screen.getByTestId('textEditor'), { target: { value: 'test body' } });
    fireEvent.click(screen.getByText('Send email'));
    const continueButton = await screen.findByRole('button', { name: /continue/i });
    fireEvent.click(continueButton);
    expect(appendMock).toHaveBeenCalledWith('send_to', JSON.stringify(['learners', 'exclude_completed']));
    expect(postBulkEmailInstructorTask).toHaveBeenCalledWith(expect.any(FormData), expect.stringContaining('test'));
  });
  test('The exclusion survives checking "All learners", which clears cohorts and tracks', async () => {
    render(renderBulkEmailForm());
    fireEvent.click(screen.getByRole('checkbox', { name: 'Students who completed the class.' }));
    fireEvent.click(screen.getByRole('checkbox', { name: 'Learners in the Audit Track' }));
    fireEvent.click(screen.getByRole('checkbox', { name: 'All learners' }));
    expect(screen.getByRole('checkbox', { name: 'Students who completed the class.' })).toBeChecked();
    expect(screen.getByRole('checkbox', { name: 'Learners in the Audit Track' })).not.toBeChecked();
  });
  test('The exclusion on its own does not count as a recipient', async () => {
    const postBulkEmailInstructorTask = jest.spyOn(bulkEmailFormApi, 'postBulkEmailInstructorTask');
    postBulkEmailInstructorTask.mockClear();
    render(renderBulkEmailForm());
    fireEvent.click(screen.getByRole('checkbox', { name: 'Students who completed the class.' }));
    fireEvent.change(screen.getByRole('textbox', { name: 'Subject' }), { target: { value: 'test subject' } });
    fireEvent.change(screen.getByTestId('textEditor'), { target: { value: 'test body' } });
    fireEvent.click(screen.getByText('Send email'));
    const continueButton = await screen.findByRole('button', { name: /continue/i });
    fireEvent.click(continueButton);
    expect(await screen.findByText('At least one recipient is required', { exact: false })).toBeInTheDocument();
    expect(postBulkEmailInstructorTask).not.toHaveBeenCalled();
  });
  test('The confirmation dialog lists exclusions separately from recipients', async () => {
    render(renderBulkEmailForm());
    fireEvent.click(screen.getByRole('checkbox', { name: 'All learners' }));
    fireEvent.click(screen.getByRole('checkbox', { name: 'Students who completed the class.' }));
    fireEvent.click(screen.getByText('Send email'));
    expect(await screen.findByText('The following people will be left out:')).toBeInTheDocument();
    expect(await screen.findByText('Students who completed the class')).toBeInTheDocument();
  });
  test('The body starts out as HTML, with the switch offering plaintext', () => {
    render(renderBulkEmailForm());
    expect(screen.getByRole('switch', { name: 'plaintext body' })).not.toBeChecked();
    expect(screen.getByTestId('textEditor')).toBeInTheDocument();
    expect(screen.queryByTestId('plainTextEditor')).not.toBeInTheDocument();
  });
  test('Switching to a plaintext body takes the formatting options away and flips the label', () => {
    render(renderBulkEmailForm());
    fireEvent.click(screen.getByRole('switch', { name: 'plaintext body' }));
    expect(screen.getByTestId('plainTextEditor')).toBeInTheDocument();
    expect(screen.queryByTestId('textEditor')).not.toBeInTheDocument();
    expect(screen.getByRole('switch', { name: 'HTML body' })).toBeChecked();
  });
  test('Switching to a plaintext body keeps the words of a rich text draft and drops the markup', () => {
    render(renderBulkEmailForm());
    fireEvent.change(screen.getByTestId('textEditor'), { target: { value: '<p>one</p><p><em>two</em></p>' } });
    fireEvent.click(screen.getByRole('switch', { name: 'plaintext body' }));
    expect(screen.getByTestId('plainTextEditor')).toHaveValue('one\ntwo');
  });
  test('A plaintext body is sent as escaped text with its line breaks intact', async () => {
    render(renderBulkEmailForm());
    fireEvent.click(screen.getByRole('switch', { name: 'plaintext body' }));
    fireEvent.click(screen.getByRole('checkbox', { name: 'Myself' }));
    fireEvent.change(screen.getByRole('textbox', { name: 'Subject' }), { target: { value: 'test subject' } });
    fireEvent.change(screen.getByTestId('plainTextEditor'), { target: { value: 'one\ntwo <three>' } });
    fireEvent.click(screen.getByText('Send email'));
    fireEvent.click(await screen.findByRole('button', { name: /continue/i }));
    expect(appendMock).toHaveBeenCalledWith('message', 'one<br />\ntwo &lt;three&gt;');
  });
  test('Switching back to an HTML body keeps what was typed as plaintext', async () => {
    render(renderBulkEmailForm());
    fireEvent.click(screen.getByRole('switch', { name: 'plaintext body' }));
    fireEvent.change(screen.getByTestId('plainTextEditor'), { target: { value: 'one\ntwo' } });
    fireEvent.click(screen.getByRole('switch', { name: 'HTML body' }));
    expect(screen.getByTestId('textEditor')).toHaveValue('one<br />\ntwo');
  });
  test('Reopening a plaintext email lands back in the plaintext box', () => {
    render(
      renderBulkEmailFormContext({
        editor: {
          editMode: true,
          emailBody: 'one<br />\ntwo',
          emailSubject: 'test',
          emailRecipients: ['test'],
          scheduleDate: formatDate(tomorrow),
          scheduleTime: '10:00',
          schedulingId: 1,
          emailId: 1,
          isLoading: false,
          errorRetrievingData: false,
        },
      }),
    );
    expect(screen.getByTestId('plainTextEditor')).toHaveValue('one\ntwo');
  });
  test('Reopening an email written as HTML lands back in the rich text editor', () => {
    render(
      renderBulkEmailFormContext({
        editor: {
          editMode: true,
          emailBody: '<p>one</p>',
          emailSubject: 'test',
          emailRecipients: ['test'],
          scheduleDate: formatDate(tomorrow),
          scheduleTime: '10:00',
          schedulingId: 1,
          emailId: 2,
          isLoading: false,
          errorRetrievingData: false,
        },
      }),
    );
    expect(screen.getByTestId('textEditor')).toBeInTheDocument();
    expect(screen.queryByTestId('plainTextEditor')).not.toBeInTheDocument();
  });
  test('Shows scheduling form when checkbox is checked and submit is changed', async () => {
    render(renderBulkEmailForm());
    const scheduleCheckbox = screen.getByText('Schedule this email for a future date');
    fireEvent.click(scheduleCheckbox);
    expect(screen.getByText('Send time'));
    expect(screen.getByText('Send date'));
    expect(screen.getByText('Schedule Email'));
  });
  test('Prevents sending email when scheduling inputs are empty', async () => {
    render(renderBulkEmailForm());
    const scheduleCheckbox = screen.getByText('Schedule this email for a future date');
    fireEvent.click(scheduleCheckbox);
    const submitButton = await screen.findByText('Schedule Email');
    fireEvent.click(submitButton);
    const continueButton = await screen.findByRole('button', { name: /continue/i });
    fireEvent.click(continueButton);
    expect(screen.getByText('Date and time cannot be blank, and must be a date in the future'));
  });
  test('Adds scheduling data to POST requests when schedule is selected', async () => {
    const postBulkEmailInstructorTask = jest.spyOn(bulkEmailFormApi, 'postBulkEmailInstructorTask');
    render(renderBulkEmailForm());
    fireEvent.click(screen.getByRole('checkbox', { name: 'Myself' }));
    fireEvent.change(screen.getByRole('textbox', { name: 'Subject' }), { target: { value: 'test subject' } });
    fireEvent.change(screen.getByTestId('textEditor'), { target: { value: 'test body' } });
    const scheduleCheckbox = screen.getByText('Schedule this email for a future date');
    fireEvent.click(scheduleCheckbox);
    const submitButton = screen.getByText('Schedule Email');
    const scheduleDate = screen.getByTestId('scheduleDate');
    const scheduleTime = screen.getByTestId('scheduleTime');
    fireEvent.change(scheduleDate, { target: { value: formatDate(tomorrow) } });
    fireEvent.change(scheduleTime, { target: { value: '10:00' } });
    fireEvent.click(submitButton);
    const continueButton = await screen.findByRole('button', { name: /continue/i });
    fireEvent.click(continueButton);
    expect(appendMock).toHaveBeenCalledWith('schedule', expect.stringContaining(formatDate(tomorrow)));
    expect(postBulkEmailInstructorTask).toHaveBeenCalledWith(expect.any(FormData), expect.stringContaining('test'));
  });
  test('will PATCH instead of POST when in edit mode', async () => {
    const axiosMock = new MockAdapter(getAuthenticatedHttpClient());
    axiosMock.onPatch().reply(200);
    render(
      renderBulkEmailFormContext({
        editor: {
          editMode: true,
          emailBody: 'test',
          emailSubject: 'test',
          emailRecipients: ['test'],
          scheduleDate: formatDate(tomorrow),
          scheduleTime: '10:00',
          schedulingId: 1,
          emailId: 1,
          isLoading: false,
          errorRetrievingData: false,
        },
      }),
    );
    const submitButton = screen.getByText('Reschedule Email');
    fireEvent.click(submitButton);
    expect(
      await screen.findByText(
        'This will not create a new scheduled email task and instead overwrite the one currently selected. Do you want to overwrite this scheduled email?',
      ),
    ).toBeInTheDocument();
    const continueButton = await screen.findByRole('button', { name: /continue/i });
    fireEvent.click(continueButton);
    expect(dispatchMock).toHaveBeenCalled();
  });
});
