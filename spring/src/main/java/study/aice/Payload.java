package study.aice;

import java.time.Instant;
import java.util.List;
import jakarta.validation.constraints.*;

class Payload {
    record CardView(long id, String category, String front, String back) {
        CardView(Card card) { this(card.id,card.category,card.front,card.back); }
    }
    record AnswerView(long cardId, boolean known, Instant at) {
        AnswerView(Answer answer) { this(answer.cardId,answer.known,answer.at); }
    }
    record AnswerInput(@NotNull @Positive Long cardId,@NotNull Boolean known) {}
    record Settings(@NotNull Boolean dark,@NotNull Boolean shuffle) {
        Settings(Preferences prefs) { this(prefs.dark,prefs.shuffle); }
    }
    record State(List<CardView> cards,List<AnswerView> answers,Settings settings) {}
}
