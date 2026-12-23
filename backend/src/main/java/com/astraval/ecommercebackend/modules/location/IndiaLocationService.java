package com.astraval.ecommercebackend.modules.location;

import java.net.http.HttpClient;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.client.JdkClientHttpRequestFactory;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;

import com.astraval.ecommercebackend.modules.backoffice.company.States;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;

/**
 * Lists the states of India for address forms. The names come from countrystatecity.in
 * (key kept on the server in CSC_API_KEY); the built-in GST state list is used whenever the key
 * is missing or the API cannot be reached, so checkout never breaks on a third-party outage.
 */
@Service
public class IndiaLocationService {

    private static final Logger log = LoggerFactory.getLogger(IndiaLocationService.class);
    private static final Duration SUCCESS_TTL = Duration.ofHours(24);
    private static final Duration FAILURE_TTL = Duration.ofMinutes(10);

    private final RestClient restClient;
    private final ObjectMapper objectMapper = new ObjectMapper();
    private final String apiKey;

    private volatile CachedStates cached;

    public IndiaLocationService(
            @Value("${csc.api.base-url:https://api.countrystatecity.in/v1}") String baseUrl,
            @Value("${csc.api.key:}") String apiKey,
            @Value("${csc.api.timeout:5s}") Duration timeout) {
        JdkClientHttpRequestFactory requestFactory = new JdkClientHttpRequestFactory(
                HttpClient.newBuilder().connectTimeout(timeout).build());
        requestFactory.setReadTimeout(timeout);
        this.restClient = RestClient.builder()
                .baseUrl(baseUrl)
                .requestFactory(requestFactory)
                .build();
        this.apiKey = apiKey == null ? "" : apiKey.trim();
    }

    /** Sorted state names of India. Never throws: falls back to the GST state list. */
    public List<String> indianStates() {
        CachedStates current = cached;
        if (current != null && Instant.now().isBefore(current.expiresAt())) {
            return current.states();
        }

        List<String> states;
        Duration ttl = SUCCESS_TTL;
        if (apiKey.isEmpty()) {
            log.warn("CSC_API_KEY is not set; serving the built-in list of Indian states.");
            states = builtInStates();
            ttl = FAILURE_TTL;
        } else {
            try {
                states = fetchFromApi();
            } catch (RuntimeException ex) {
                log.warn("countrystatecity.in lookup failed; serving the built-in list of Indian states: {}", ex.getMessage());
                states = builtInStates();
                ttl = FAILURE_TTL;
            }
        }

        cached = new CachedStates(states, Instant.now().plus(ttl));
        return states;
    }

    private List<String> fetchFromApi() {
        String body = restClient.get()
                .uri("/countries/IN/states")
                .header("X-CSCAPI-KEY", apiKey)
                .accept(org.springframework.http.MediaType.APPLICATION_JSON)
                .retrieve()
                .body(String.class);
        if (body == null || body.isBlank()) {
            throw new IllegalStateException("empty response");
        }

        List<String> names = new ArrayList<>();
        try {
            JsonNode root = objectMapper.readTree(body);
            for (JsonNode item : root) {
                String name = item.path("name").asText("").trim();
                if (!name.isEmpty()) {
                    names.add(name);
                }
            }
        } catch (Exception ex) {
            throw new IllegalStateException("unreadable response", ex);
        }
        if (names.isEmpty()) {
            throw new IllegalStateException("no states in response");
        }
        return sorted(names);
    }

    private static List<String> builtInStates() {
        return sorted(new ArrayList<>(States.ALL.values()));
    }

    private static List<String> sorted(List<String> names) {
        return names.stream().distinct().sorted(Comparator.naturalOrder()).toList();
    }

    private record CachedStates(List<String> states, Instant expiresAt) {}
}
