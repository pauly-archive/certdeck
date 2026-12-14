package study.aice;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.WebApplicationType;
import org.springframework.boot.autoconfigure.SpringBootApplication;

@SpringBootApplication
public class CardApplication {
    public static void main(String[] args) {
        SpringApplication app = new SpringApplication(CardApplication.class);
        boolean importing = System.getenv("IMPORT_SNAPSHOT") != null;
        if (importing) app.setWebApplicationType(WebApplicationType.NONE);
        var context = app.run(args);
        if (importing) context.close();
    }
}
