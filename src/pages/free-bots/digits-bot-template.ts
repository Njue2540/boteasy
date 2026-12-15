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

type TDigitsRecoveryConfig = {
    barrier: TDigitsBarrier;
    contract_type: 'DIGITOVER' | 'DIGITUNDER';
    prediction_before_loss: number;
    prediction_after_loss: number;
    stake: number;
    reset_stake: number;
    take_profit: number;
    martingale: number;
};

const RECOVERY_CONFIGS: Record<TDigitsBarrier, TDigitsRecoveryConfig> = {
    over1: {
        barrier: 'over1',
        contract_type: 'DIGITOVER',
        prediction_before_loss: 1,
        prediction_after_loss: 3,
        stake: 0.5,
        reset_stake: 0.5,
        take_profit: 0.5,
        martingale: 2,
    },
    over2: {
        barrier: 'over2',
        contract_type: 'DIGITOVER',
        prediction_before_loss: 2,
        prediction_after_loss: 3,
        stake: 0.5,
        reset_stake: 0.5,
        take_profit: 0.5,
        martingale: 2,
    },
    under7: {
        barrier: 'under7',
        contract_type: 'DIGITUNDER',
        prediction_before_loss: 7,
        prediction_after_loss: 6,
        stake: 0.5,
        reset_stake: 0.5,
        take_profit: 0.5,
        martingale: 2,
    },
    under8: {
        barrier: 'under8',
        contract_type: 'DIGITUNDER',
        prediction_before_loss: 8,
        prediction_after_loss: 6,
        stake: 0.5,
        reset_stake: 0.5,
        take_profit: 0.5,
        martingale: 2,
    },
};

const settingsChain = (config: TDigitsRecoveryConfig): string => {
    const setters: Array<[string, number]> = [
        ['digits_set_stake', config.stake],
        ['digits_set_reset_stake', config.reset_stake],
        ['digits_set_prediction_before', config.prediction_before_loss],
        ['digits_set_prediction_after', config.prediction_after_loss],
        ['digits_set_take_profit', config.take_profit],
        ['digits_set_martingale', config.martingale],
    ];

    const build = (index: number): string => {
        if (index >= setters.length) {
            // Outcome hook: start virtually and only trade real after a virtual win.
            return `<block type="virtual_hook_outcome">
                <field name="ENABLED">TRUE</field>
                <field name="START_MODE">virtual</field>
                <field name="ENTER_AFTER_LOSSES">1</field>
                <field name="RETURN_RULE">consecutive_wins</field>
                <field name="TARGET">1</field>
                <field name="WINDOW">1</field>
                <field name="PATTERN">LLW</field>
              </block>`;
        }

        const [type, value] = setters[index];
        return `<block type="${type}">
            <field name="VALUE">${value}</field>
            <next>${build(index + 1)}</next>
          </block>`;
    };

    return build(0);
};

/**
 * Builds the recovery bot: the Digits entry condition gates the purchase, the
 * stake and prediction come from the money management blocks, and the restart
 * rules journal each result, reset the stake after a win, stop at take profit
 * and let the virtual hook recover after a loss.
 */
export const buildDigitsRecoveryBotXml = (barrier: TDigitsBarrier): string => {
    const config = RECOVERY_CONFIGS[barrier] ?? RECOVERY_CONFIGS.under8;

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
                <field name="TYPE_LIST">${config.contract_type}</field>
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
    <statement name="INITIALIZATION">${settingsChain(config)}</statement>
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
          <block type="digits_prediction_value"></block>
        </value>
        <value name="AMOUNT">
          <block type="digits_stake_value"></block>
        </value>
        <field name="AMOUNT_LIMITS"></field>
      </block>
    </statement>
  </block>
  <block type="tick_analysis" x="0" y="620">
    <statement name="TICKANALYSIS_STACK">
      <block type="digits_condition">
        <field name="BARRIER">${config.barrier}</field>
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
            <field name="PURCHASE_LIST">${config.contract_type}</field>
          </block>
        </statement>
      </block>
    </statement>
  </block>
  <block type="after_purchase" x="440" y="300">
    <statement name="AFTERPURCHASE_STACK">
      <block type="digits_after_trade">
        <value name="PROFIT">
          <block type="read_details">
            <field name="DETAIL_INDEX">4</field>
          </block>
        </value>
      </block>
    </statement>
  </block>
</xml>`;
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
