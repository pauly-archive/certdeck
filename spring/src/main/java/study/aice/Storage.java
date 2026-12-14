package study.aice;

import jakarta.persistence.*;
import java.time.Instant;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

@Entity @Table(name="cards")
class Card {
    @Id Long id;
    String category;
    @Column(columnDefinition="text") String front;
    @Column(columnDefinition="text") String back;
    protected Card() {}
    Card(Long id, String category, String front, String back) {
        this.id=id; this.category=category; this.front=front; this.back=back;
    }
}
@Entity @Table(name="answers")
class Answer {
    @Id @GeneratedValue(strategy=GenerationType.IDENTITY) Long id;
    @Column(name="card_id") Long cardId;
    boolean known;
    @Column(name="answered_at") Instant at;
    protected Answer() {}
    Answer(Long cardId, boolean known, Instant at) {
        this.cardId=cardId; this.known=known; this.at=at;
    }
}
@Entity @Table(name="settings")
class Preferences {
    @Id Integer id;
    boolean dark;
    boolean shuffle;
    protected Preferences() {}
    Preferences(boolean dark, boolean shuffle) { this.id=1; this.dark=dark; this.shuffle=shuffle; }
}
interface CardRepo extends JpaRepository<Card,Long> { List<Card> findAllByOrderByIdAsc(); }
interface AnswerRepo extends JpaRepository<Answer,Long> { List<Answer> findAllByOrderByAtAscIdAsc(); }
interface PrefRepo extends JpaRepository<Preferences,Integer> {}
