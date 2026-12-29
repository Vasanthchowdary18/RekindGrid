package in.rekindgrid;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;

@SpringBootApplication
@org.springframework.scheduling.annotation.EnableScheduling
public class RekindGridApplication {

	public static void main(String[] args) {
		SpringApplication.run(RekindGridApplication.class, args);
	}

}
