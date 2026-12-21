package com.astraval.ecommercebackend.modules.backoffice;

import static org.assertj.core.api.Assertions.assertThat;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.params.provider.ValueSource;
import com.astraval.ecommercebackend.modules.backoffice.company.States;

class StatesTests {
    @ParameterizedTest
    @CsvSource(delimiter = '|', value = {
        "33|33", "Tamil Nadu|33", "tamil nadu|33", "TAMILNADU|33", "Tamil-Nadu|33", " TN |33",
        "Karnataka|29", "KA|29", "Orissa|21", "Odisha|21", "Pondicherry|34", "J&K|01", "Jammu & Kashmir|01",
        "New Delhi|07", "Andaman & Nicobar|35", "Telangana|36", "TS|36", "Dadra and Nagar Haveli|26"})
    void recognisesNamesSpellingsAndAbbreviations(String input, String code) {
        assertThat(States.code(input)).isEqualTo(code);
    }

    @ParameterizedTest @ValueSource(strings = {"", "  ", "California", "Tamil", "99", "UK"})
    void unknownStatesHaveNoCode(String input) {
        assertThat(States.code(input)).isNull();
    }
}
