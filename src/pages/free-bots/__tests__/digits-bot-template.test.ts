import { buildDigitsRecoveryBotXml } from '../digits-bot-template';

describe('Digits recovery bot template', () => {
    it('gates Over 1 with the entry condition and its own prediction', () => {
        const xml = buildDigitsRecoveryBotXml('over1');

        expect(xml).toContain('<field name="TYPE_LIST">DIGITOVER</field>');
        expect(xml).toContain('<field name="PURCHASE_LIST">DIGITOVER</field>');
        expect(xml).toContain('<field name="BARRIER">over1</field>');
        expect(xml).toContain('<block type="digits_entry"></block>');
        expect(xml).toMatch(/digits_set_prediction_before[\s\S]*?<field name="VALUE">1<\/field>/);
    });

    it.each([
        ['under7', '7', '6'],
        ['under8', '8', '6'],
    ])('gates %s with the same entry condition and its own prediction', (barrier, before, after) => {
        const xml = buildDigitsRecoveryBotXml(barrier as 'under7' | 'under8');

        expect(xml).toContain('<field name="TYPE_LIST">DIGITUNDER</field>');
        expect(xml).toContain('<field name="PURCHASE_LIST">DIGITUNDER</field>');
        expect(xml).toContain(`<field name="BARRIER">${barrier}</field>`);
        expect(xml).toContain('<block type="digits_entry"></block>');
        expect(xml).toMatch(
            new RegExp(`digits_set_prediction_before[\\s\\S]*?<field name="VALUE">${before}</field>`)
        );
        expect(xml).toMatch(new RegExp(`digits_set_prediction_after[\\s\\S]*?<field name="VALUE">${after}</field>`));
    });
});
