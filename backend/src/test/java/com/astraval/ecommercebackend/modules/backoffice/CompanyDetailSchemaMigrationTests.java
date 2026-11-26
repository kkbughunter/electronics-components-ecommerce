package com.astraval.ecommercebackend.modules.backoffice;
import com.astraval.ecommercebackend.modules.backoffice.company.CompanyDetail;
import com.astraval.ecommercebackend.modules.backoffice.company.CompanyDetailRepository;
import com.astraval.ecommercebackend.modules.backoffice.company.CompanyService;

import static org.assertj.core.api.Assertions.assertThat;

import java.sql.DriverManager;
import java.util.UUID;

import org.hibernate.cfg.Configuration;
import org.junit.jupiter.api.Test;
import static org.mockito.Mockito.*;

class CompanyDetailSchemaMigrationTests {
    @Test
    void addsPaymentFeeColumnsToAnExistingCompanyWithoutNullValues() throws Exception {
        var url = "jdbc:h2:mem:" + UUID.randomUUID() + ";MODE=PostgreSQL;DB_CLOSE_DELAY=-1";
        try (var connection = DriverManager.getConnection(url, "sa", "");
                var statement = connection.createStatement()) {
            statement.execute("""
                    create table company_detail (
                        id bigint primary key,
                        version bigint,
                        business_name varchar(255),
                        address varchar(1000),
                        state_code varchar(255),
                        gstin varchar(255),
                        phone varchar(255),
                        email varchar(255),
                        billing_enabled boolean not null,
                        gst_registered boolean not null,
                        cost_policy varchar(255),
                        invoice_prefix varchar(255),
                        invoice_sequence bigint not null,
                        financial_year varchar(255),
                        declaration varchar(1000)
                    )
                    """);
            statement.execute("""
                    insert into company_detail
                        (id, business_name, billing_enabled, gst_registered, cost_policy,
                         invoice_prefix, invoice_sequence)
                    values (1, 'Existing store', false, true, 'HIGHEST', 'VP', 0)
                    """);
        }

        var hibernate = new Configuration()
                .addAnnotatedClass(CompanyDetail.class)
                .setProperty("hibernate.connection.url", url)
                .setProperty("hibernate.connection.username", "sa")
                .setProperty("hibernate.connection.password", "")
                .setProperty("hibernate.connection.driver_class", "org.h2.Driver")
                .setProperty("hibernate.hbm2ddl.auto", "update")
                .setProperty("hibernate.physical_naming_strategy",
                        "org.hibernate.boot.model.naming.CamelCaseToUnderscoresNamingStrategy");
        try (var sessionFactory = hibernate.buildSessionFactory()) {
            // Building the real Hibernate schema is the behavior under test.
        }

        try (var connection = DriverManager.getConnection(url, "sa", "");
                var statement = connection.createStatement();
                var result = statement.executeQuery("""
                        select collect_payment_fee, payment_fee_percentage
                        from company_detail where id = 1
                        """)) {
            assertThat(result.next()).isTrue();
            assertThat(result.getBoolean("collect_payment_fee")).isTrue();
            assertThat(result.wasNull()).isFalse();
            assertThat(result.getBigDecimal("payment_fee_percentage")).isEqualByComparingTo("2.00");
        }
    }

    @Test
    void normalizesNullValuesLeftByAPartiallyAppliedDeployment() throws Exception {
        var url = "jdbc:h2:mem:" + UUID.randomUUID() + ";MODE=PostgreSQL;DB_CLOSE_DELAY=-1";
        createLegacyCompanyTable(url, true);

        try (var sessionFactory = hibernate(url).buildSessionFactory();
                var session = sessionFactory.openSession()) {
            var transaction = session.beginTransaction();
            var company = session.find(CompanyDetail.class, 1L);
            var repository = mock(CompanyDetailRepository.class);
            when(repository.existsById(1L)).thenReturn(true);
            when(repository.findById(1L)).thenReturn(java.util.Optional.of(company));
            when(repository.saveAndFlush(company)).thenReturn(company);

            new CompanyService(repository).initialize();
            transaction.commit();
        }

        try (var connection = DriverManager.getConnection(url, "sa", "");
                var statement = connection.createStatement();
                var result = statement.executeQuery("select collect_payment_fee, payment_fee_percentage from company_detail where id=1")) {
            assertThat(result.next()).isTrue();
            assertThat(result.getBoolean("collect_payment_fee")).isTrue();
            assertThat(result.wasNull()).isFalse();
            assertThat(result.getBigDecimal("payment_fee_percentage")).isEqualByComparingTo("2.00");
        }
    }

    private void createLegacyCompanyTable(String url, boolean includeNullableFeeColumns) throws Exception {
        try (var connection = DriverManager.getConnection(url, "sa", "");
                var statement = connection.createStatement()) {
            statement.execute("""
                    create table company_detail (
                        id bigint primary key, version bigint, business_name varchar(255), address varchar(1000),
                        state_code varchar(255), gstin varchar(255), phone varchar(255), email varchar(255),
                        billing_enabled boolean not null, gst_registered boolean not null, cost_policy varchar(255),
                        invoice_prefix varchar(255), invoice_sequence bigint not null, financial_year varchar(255),
                        declaration varchar(1000)%s
                    )
                    """.formatted(includeNullableFeeColumns
                            ? ", collect_payment_fee boolean, payment_fee_percentage numeric(5,2)"
                            : ""));
            statement.execute("""
                    insert into company_detail
                        (id, version, business_name, billing_enabled, gst_registered, cost_policy, invoice_prefix, invoice_sequence)
                    values (1, 0, 'Existing store', false, true, 'HIGHEST', 'VP', 0)
                    """);
        }
    }

    private Configuration hibernate(String url) {
        return new Configuration()
                .addAnnotatedClass(CompanyDetail.class)
                .setProperty("hibernate.connection.url", url)
                .setProperty("hibernate.connection.username", "sa")
                .setProperty("hibernate.connection.password", "")
                .setProperty("hibernate.connection.driver_class", "org.h2.Driver")
                .setProperty("hibernate.hbm2ddl.auto", "update")
                .setProperty("hibernate.physical_naming_strategy",
                        "org.hibernate.boot.model.naming.CamelCaseToUnderscoresNamingStrategy");
    }
}
