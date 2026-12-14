package study.aice;

import jakarta.validation.Valid;
import java.util.Map;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;
import static study.aice.Payload.*;

@RestController @RequestMapping("/api")
public class StudyApi {
    private final CardRepo cards;
    private final AnswerRepo answers;
    private final PrefRepo prefs;
    private final JdbcTemplate jdbc;
    StudyApi(CardRepo cards, AnswerRepo answers, PrefRepo prefs, JdbcTemplate jdbc) {
        this.cards=cards; this.answers=answers; this.prefs=prefs; this.jdbc=jdbc;
    }
    @GetMapping("/health")
    public Map<String, Boolean> health() {
        jdbc.queryForObject("SELECT 1", Integer.class);
        return Map.of("ok",true);
    }
    @GetMapping("/state") @Transactional(readOnly=true)
    public State state() {
        return new State(cards.findAllByOrderByIdAsc().stream().map(CardView::new).toList(),
            answers.findAllByOrderByAtAscIdAsc().stream().map(AnswerView::new).toList(),
            new Settings(prefs.findById(1).orElseThrow()));
    }
    @PostMapping("/answers") @ResponseStatus(HttpStatus.CREATED) @Transactional
    public AnswerView respond(@Valid @RequestBody AnswerInput body) {
        if (!cards.existsById(body.cardId())) throw new ResponseStatusException(HttpStatus.NOT_FOUND,"없는 카드입니다.");
        return new AnswerView(answers.save(new Answer(body.cardId(),body.known(),Instant.now().truncatedTo(ChronoUnit.MICROS))));
    }
    @PutMapping("/settings") @Transactional
    public Settings settings(@Valid @RequestBody Settings body) {
        return new Settings(prefs.save(new Preferences(body.dark(), body.shuffle())));
    }
    @DeleteMapping("/answers") @ResponseStatus(HttpStatus.NO_CONTENT) @Transactional
    public void reset() { answers.deleteAllInBatch(); }
}
