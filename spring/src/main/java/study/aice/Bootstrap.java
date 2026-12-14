package study.aice;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.*;
import jakarta.persistence.EntityManager;
import java.nio.file.*;
import java.util.*;
import java.time.temporal.ChronoUnit;
import org.slf4j.LoggerFactory;
import org.springframework.boot.ApplicationRunner;
import org.springframework.boot.ApplicationArguments;
import org.springframework.core.io.ClassPathResource;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;
import static study.aice.Payload.*;

@Component
public class Bootstrap implements ApplicationRunner {
    private final CardRepo cards;
    private final AnswerRepo answers;
    private final PrefRepo prefs;
    private final EntityManager em;
    private final ObjectMapper json;
    Bootstrap(CardRepo cards, AnswerRepo answers, PrefRepo prefs, EntityManager em, ObjectMapper json) {
        this.cards=cards; this.answers=answers; this.prefs=prefs; this.em=em; this.json=json;
    }
    private static void require(boolean b, String message) { if (!b) throw new IllegalStateException(message); }
    @Override @Transactional(rollbackFor=Exception.class)
    public void run(ApplicationArguments ignored) throws Exception {
        String source = System.getenv("IMPORT_SNAPSHOT");
        if(source == null && cards.count()>0) {
            if(!prefs.existsById(1)) prefs.save(new Preferences(false,true));
            return;
        }
        require(cards.count()==0 && answers.count()==0 && prefs.count()==0,"Target must be empty; nothing was overwritten.");
        List<CardView> deck;
        List<AnswerView> history=List.of();
        Settings settings=new Settings(false,true);
        if (source == null) {
            try(var in=new ClassPathResource("cards.json").getInputStream()) {
                var root=json.readTree(in);
                deck=json.convertValue(root.isArray()?root:root.required("cards"), new TypeReference<List<CardView>>(){});
            }
        } else {
            State snapshot=json.copy().enable(DeserializationFeature.FAIL_ON_MISSING_CREATOR_PROPERTIES)
                .enable(DeserializationFeature.FAIL_ON_NULL_CREATOR_PROPERTIES)
                .enable(DeserializationFeature.FAIL_ON_NULL_FOR_PRIMITIVES)
                .readValue(Path.of(source).toFile(),State.class);
            deck=snapshot.cards(); history=snapshot.answers(); settings=snapshot.settings();
        }
        require(!deck.isEmpty(),"Deck is empty");
        Set<Long> ids=new HashSet<>();
        for (var c:deck) {
            require(c.id()>0 && ids.add(c.id()) && c.category()!=null && !c.category().isBlank() && c.front()!=null && !c.front().isBlank() && c.back()!=null && !c.back().isBlank(),"Invalid card");
            em.persist(new Card(c.id(),c.category(),c.front(),c.back()));
        }
        em.flush();
        for(var a:history) {
            require(ids.contains(a.cardId()) && a.at()!=null && a.at().equals(a.at().truncatedTo(ChronoUnit.MICROS)),"Invalid answer or unsupported timestamp precision");
            em.persist(new Answer(a.cardId(),a.known(),a.at()));
        }
        em.persist(new Preferences(settings.dark(),settings.shuffle()));
        em.flush(); em.clear();
        require(deck.stream().sorted(Comparator.comparingLong(CardView::id)).toList().equals(cards.findAllByOrderByIdAsc().stream().map(CardView::new).toList()),"Card verification failed");
        require(history.stream().sorted(Comparator.comparing(AnswerView::at)).toList().equals(answers.findAllByOrderByAtAscIdAsc().stream().map(AnswerView::new).toList()),"Answer verification failed");
        require(settings.equals(new Settings(prefs.findById(1).orElseThrow())),"Settings verification failed");
        LoggerFactory.getLogger(Bootstrap.class).info("Verified {} cards, {} answers and settings.",deck.size(),history.size());
    }
}
