export type SelectOption = {
    label: string;
    value: string;
};

export const GENDER_OPTIONS: SelectOption[] = [
    { label: 'Male', value: 'MALE' },
    { label: 'Female', value: 'FEMALE' },
    { label: 'Other', value: 'OTHER' },
];

export const GRADE_OPTIONS: SelectOption[] = [
    { label: 'EXECUTIVE', value: 'EXECUTIVE' },
    { label: 'WORKMAN', value: 'WORKMAN' },
    { label: 'APPRENTICE', value: 'APPRENTICE' },
    { label: 'TRAINEE', value: 'TRAINEE' },
    { label: 'LOCAL', value: 'LOCAL' },
];

export const EMPLOYEE_GROUP_OPTIONS: SelectOption[] = [
    { label: 'Manager', value: 'Manager' },
    { label: 'Non Manager', value: 'Non Manager' },
    { label: 'Workman', value: 'Workman' },
];

export const ON_ROLL_CONTRACT_OPTIONS: SelectOption[] = [
    { label: 'On-Roll', value: 'On-Roll' },
    { label: 'Contract', value: 'Contract' },
];

export const EMPLOYEE_STATUS_OPTIONS: SelectOption[] = [
    { label: 'Active', value: 'Active' },
    { label: 'Inactive', value: 'Inactive' },
];

export const DEPARTMENT_GROUP_OPTIONS: SelectOption[] = [
    { label: 'AC ELECTRICAL', value: 'AC ELECTRICAL' },
    { label: 'HEMM', value: 'HEMM' },
    { label: 'HEMM LS', value: 'HEMM LS' },
    { label: 'HEMM AUTOELECTRICAL', value: 'HEMM AUTOELECTRICAL' },
    { label: 'STORES AND PROCUREMENT', value: 'STORES AND PROCUREMENT' },
    { label: 'OPERATORS', value: 'OPERATORS' },
    { label: 'HR/ADMIN/FINANCE', value: 'HR/ADMIN/FINANCE' },
    { label: 'OTHERS/UNDEFINED', value: 'OTHERS/UNDEFINED' },
    { label: 'CRUSHER & SCREENING', value: 'CRUSHER & SCREENING' },
    { label: 'MINING', value: 'MINING' },
];

export const ORGANIZATION_OPTIONS: SelectOption[] = [
    { label: 'LMEL', value: 'LMEL' },
    { label: 'TSMPL', value: 'TSMPL' },
    { label: 'MTLL', value: 'MTLL' },
    { label: 'TEIPL', value: 'TEIPL' },
    { label: 'LICL', value: 'LICL' },
    { label: 'TLSPL', value: 'TLSPL' },
];
