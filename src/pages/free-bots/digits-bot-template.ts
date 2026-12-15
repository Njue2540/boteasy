import type { TDigitsBarrier } from '@/digits/digits-engine';

type TDigitsBotConfig = {
    barrier: TDigitsBarrier;
    digit: number;
    contract_type: 'DIGITOVER' | 'DIGITUNDER';
};

const BOT_CONFIGS: Record<TDigitsBarrier, TDigitsBotConfig> = {
    over1: { barrier: 'over1', digit: 1, contract_type: 'DIGITOVER' },
    over2: { barrier: 'over2', digit: 2, contract_type: 'DIGITOVER' },
    under7: { barrier: 'under7', digit: 7, contract_type: 'DIGITUNDER' },
    under8: { barrier: 'under8', digit: 8, contract_type: 'DIGITUNDER' },
};

/**
 * Builds a ready-to-load bot for one digit barrier. The strategy analyses the
 * tick stream inside "Run on every tick" and only purchases while the Digits
 * entry condition holds; `trade_again` keeps it running continuously.
 */
export const buildDigitsBotXml = (barrier: TDigitsBarrier): string => {
    const { digit, contract_type } = BOT_CONFIGS[barrier] ?? BOT_CONFIGS.over1;

    return `<xml xmlns="http://www.w3.org/1999/xhtml" collection="false" is_dbot="true">
  <variables></variables>
  <block type="trade_definition" x="0" y="0">
    <statement name="TRADE_OPTIONS">
      <block type="trade_definition_market" deletable="false" movable="false">
        <field name="MARKET_LIST">synthetic_index</field>
        <field name="SUBMARKET_LIST">random_index</field>
        <field name="SYMBOL_LIST">R_50</field>
        <next>
          <block type="trade_definition_tradetype" deletable="false" movable="false">
            <field name="TRADETYPECAT_LIST">digits</field>
            <field name="TRADETYPE_LIST">overunder</field>
            <next>
              <block type="trade_definition_contracttype" deletable="false" movable="false">
                <field name="TYPE_LIST">${contract_type}</field>
                <next>
                  <block type="trade_definition_candleinterval" deletable="false" movable="false">
                    <field name="CANDLEINTERVAL_LIST">60</field>
                    <next>
                      <block type="trade_definition_restartbuysell" deletable="false" movable="false">
                        <field name="TIME_MACHINE_ENABLED">FALSE</field>
                        <next>
                          <block type="trade_definition_restartonerror" deletable="false" movable="false">
                            <field name="RESTARTONERROR">TRUE</field>
                          </block>
                        </next>
                      </block>
                    </next>
                  </block>
                </next>
              </block>
            </next>
          </block>
        </next>
      </block>
    </statement>
    <statement name="SUBMARKET">
      <block type="trade_definition_tradeoptions">
        <mutation has_first_barrier="false" has_second_barrier="false" has_prediction="true"></mutation>
        <field name="DURATIONTYPE_LIST">t</field>
        <field name="CURRENCY_LIST">USD</field>
        <value name="DURATION">
          <shadow type="math_number_positive">
            <field name="NUM">1</field>
          </shadow>
        </value>
        <value name="PREDICTION">
          <shadow type="math_number_positive">
            <field name="NUM">${digit}</field>
          </shadow>
        </value>
        <value name="AMOUNT">
          <shadow type="math_number_positive">
            <field name="NUM">1</field>
          </shadow>
        </value>
        <field name="AMOUNT_LIMITS"></field>
      </block>
    </statement>
  </block>
  <block type="tick_analysis" x="0" y="420">
    <statement name="TICKANALYSIS_STACK">
      <block type="digits_condition">
        <field name="BARRIER">${barrier}</field>
        <field name="THRESHOLD">10.3</field>
        <field name="WINDOW">1000</field>
      </block>
    </statement>
  </block>
  <block type="before_purchase" x="440" y="0">
    <statement name="BEFOREPURCHASE_STACK">
      <block type="controls_if">
        <value name="IF0">
          <block type="digits_entry"></block>
        </value>
        <statement name="DO0">
          <block type="purchase">
            <field name="PURCHASE_LIST">${contract_type}</field>
          </block>
        </statement>
      </block>
    </statement>
  </block>
  <block type="after_purchase" x="440" y="300">
    <statement name="AFTERPURCHASE_STACK">
      <block type="trade_again"></block>
    </statement>
  </block>
</xml>`;
};
