import { FnConvertDateToUtcOrUtcToLocalDate } from '@n20a/libmiscfn';

const padDatePart = (value: number): string => value.toString().padStart(2, '0');

/* Format year/month/day using app date format without UTC timezone shift. */
const formatLocalCalendarDate = (
    year: number,
    month: number,
    day: number,
    dateFormat: string = 'MM/dd/yyyy'
): string => {
    const format = dateFormat || 'MM/dd/yyyy';
    if (format === 'MM/dd/yyyy') {
        return `${padDatePart(month)}/${padDatePart(day)}/${year}`;
    }
    return `${padDatePart(day)}/${padDatePart(month)}/${year}`;
};

/* API expects StartDate / EndDate as MM/DD/YYYY — same calendar day the user picked. */
export const formatFilterLogDate = (
    dateValue: unknown,
    dateFormat: string = 'MM/dd/yyyy'
): string => {
    const format = dateFormat || 'MM/dd/yyyy';

    if (dateValue == null || dateValue === '') {
        return '';
    }

    if (dateValue instanceof Date && !isNaN(dateValue.getTime())) {
        return formatLocalCalendarDate(
            dateValue.getFullYear(),
            dateValue.getMonth() + 1,
            dateValue.getDate(),
            format
        );
    }

    const dateText = String(dateValue).trim();
    if (!dateText) {
        return '';
    }

    const slashParts = dateText.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/);
    if (slashParts) {
        const first = Number(slashParts[1]);
        const second = Number(slashParts[2]);
        const year = Number(slashParts[3]);
        if (format === 'MM/dd/yyyy') {
            return formatLocalCalendarDate(year, first, second, format);
        }
        return formatLocalCalendarDate(year, second, first, format);
    }

    const isoParts = dateText.match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (isoParts) {
        return formatLocalCalendarDate(
            Number(isoParts[1]),
            Number(isoParts[2]),
            Number(isoParts[3]),
            format
        );
    }

    return FnConvertDateToUtcOrUtcToLocalDate(format, dateText, false, false);
};

const getYesterdayDate = (): Date => {
    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);
    return yesterday;
};

export const getFilterLogDefaultStartDate = (dateFormat: string = 'MM/dd/yyyy'): string =>
    formatFilterLogDate(getYesterdayDate(), dateFormat);

export const getFilterLogDefaultEndDate = (dateFormat: string = 'MM/dd/yyyy'): string =>
    formatFilterLogDate(new Date(), dateFormat);

export const resolveFilterLogDateRange = (
    startDate: unknown,
    endDate: unknown,
    dateFormat: string = 'MM/dd/yyyy'
): { StartDate: string; EndDate: string } => ({
    StartDate: formatFilterLogDate(startDate, dateFormat) || getFilterLogDefaultStartDate(dateFormat),
    EndDate: formatFilterLogDate(endDate, dateFormat) || getFilterLogDefaultEndDate(dateFormat),
});
