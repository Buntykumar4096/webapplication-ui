package com.roomkhojo.config;
import org.springframework.context.annotation.*;import org.springframework.scheduling.annotation.EnableAsync;import org.springframework.scheduling.concurrent.ThreadPoolTaskExecutor;
@Configuration @EnableAsync public class AuthMailConfig {
 @Bean("authMailExecutor") public java.util.concurrent.Executor authMailExecutor(){var executor=new ThreadPoolTaskExecutor();executor.setCorePoolSize(1);executor.setMaxPoolSize(2);executor.setQueueCapacity(200);executor.setThreadNamePrefix("auth-mail-");executor.setRejectedExecutionHandler(new java.util.concurrent.ThreadPoolExecutor.DiscardPolicy());executor.initialize();return executor;}
}
